import {
  BadRequestError,
  ConnectionError,
  ModuleName,
  SystemBridgeWebSocket,
  type AudioControl,
  type CameraControlRequest,
  type CameraSize,
  type DataMissingError,
  type DesktopWindowStateRequest,
  type DiscordControl,
  type DisplayControl,
  HyprlandDirection,
  HyprlandDispatcher,
  type HyprlandEvent,
  type HyprlandSetWindowRequest,
  type KeepAwakeRequest,
  type MediaControl,
  ModuleDataUpdate,
  type ModulesData,
  type Notification,
  type NotificationButton,
  type NotificationEvent,
  type OmarchyAction,
  type OpenTarget,
  type ServiceActionResult,
  type Settings,
  type SettingsCommandDefinition,
  type SettingsMediaDirectory,
  type WebSocketError,
} from "@timmo001/effect-system-bridge";
import {
  type Cause,
  Context,
  Data,
  Effect,
  Layer,
  Match,
  Option,
  Redacted,
  Schedule,
  Schema,
  Stream,
  Struct,
} from "effect";
import { AsyncResult, Atom, AtomRegistry } from "effect/reactivity";

import { defaultRegistry } from "~/lit-effect/atom-controller";

import { pairWithCode } from "./backend";
import {
  type ConnectionSettings,
  loadConnectionSettings,
  saveConnectionSettings,
  takePairCode,
} from "./connection-settings";
import { webSocket } from "./env";

/**
 * The registry every component reads its atoms from: the one `AtomController`
 * falls back to, as nothing provides another.
 */
export const registry = defaultRegistry;

const MAX_RETRIES = 3;

const RETRY_DELAY = "2 seconds";

export type BridgeError =
  WebSocketError | DataMissingError | Cause.NoSuchElementError;

type Socket = SystemBridgeWebSocket["Service"];

/** A tagged enum case that carries nothing but its tag. */
type NoFields = Record<never, never>;

type ConnectionState = Data.TaggedEnum<{
  Connected: { readonly socket: Socket };
  Disconnected: { readonly error: string };
}>;

export const ConnectionState = Data.taggedEnum<ConnectionState>();

export interface ConnectionStatus {
  readonly isConnected: boolean;
  readonly error: string | null;
}

/** Turns a connector error into a message for the page. */
export const errorMessage = (error: BridgeError): string =>
  Match.value(error).pipe(
    Match.tag(
      "AuthenticationError",
      () =>
        "Invalid key. Please check your connection settings and update your key.",
    ),
    Match.tag(
      "RequestTimeoutError",
      () => "System Bridge didn't reply in time. Please try again.",
    ),
    // The backend's messages are Go errors, which start in lower case
    Match.orElse(
      ({ message }) => `${message.charAt(0).toUpperCase()}${message.slice(1)}`,
    ),
  );

/** The result of an action, shaped for `renderPageResult`. */
export function actionResult<A>(
  result: AsyncResult.AsyncResult<A, BridgeError>,
  successMessage: string,
): { success: boolean; message: string } | null {
  if (result.waiting) return null;

  if (AsyncResult.isSuccess(result)) {
    return { success: true, message: successMessage };
  }

  if (!AsyncResult.isFailure(result)) return null;

  return {
    success: false,
    message: Option.match(AsyncResult.error(result), {
      onNone: () => "Something went wrong",
      onSome: errorMessage,
    }),
  };
}

/** An action atom that takes no argument. */
export type ActionAtom = Atom.Writable<
  AsyncResult.AsyncResult<unknown, BridgeError>,
  undefined
>;

/**
 * Runs an action atom as `gw-action-button`'s `action`, which rejects with
 * why it failed in words the page can show. The atom keeps its result, so an
 * alert listing failures and anything showing what it returned still see it.
 */
export const runAction = (atom: ActionAtom) => async () => {
  const unmount = registry.mount(atom);

  try {
    registry.set(atom, undefined);

    await Effect.runPromise(
      AtomRegistry.getResult(registry, atom, { suspendOnWaiting: true }).pipe(
        Effect.mapError((error) => new Error(errorMessage(error))),
      ),
    );
  } finally {
    unmount();
  }
};

/** Why an action failed, if it did, for an alert listing failures. */
const failureMessage = (
  result: AsyncResult.AsyncResult<unknown, BridgeError>,
): string[] => {
  const outcome = actionResult(result, "");

  return outcome?.success === false ? [outcome.message] : [];
};

/** An action run from a table row's menu, so its failure can be shown. */
interface RowAction {
  readonly name: string;
  readonly result: Atom.Atom<AsyncResult.AsyncResult<unknown, BridgeError>>;
}

const rowActions = Atom.family((_page: "desktop" | "processes") =>
  Atom.make<readonly RowAction[]>([]).pipe(Atom.keepAlive),
);

/** Why a page's row actions that failed last time failed, by the row's name. */
export const rowFailures = Atom.family((page: "desktop" | "processes") =>
  Atom.make((get) =>
    get(rowActions(page)).flatMap(({ name, result }) =>
      failureMessage(get(result)).map((message) => `${name}: ${message}`),
    ),
  ),
);

/**
 * Runs a table row's action. The page's `rowFailures` is told of it first, so
 * something is reading the action while it runs.
 */
export const runRowAction = <Arg>(
  page: "desktop" | "processes",
  name: string,
  action: Atom.Writable<AsyncResult.AsyncResult<unknown, BridgeError>, Arg>,
  arg: Arg,
) => {
  registry.update(rowActions(page), (ran) => [
    ...ran.filter((each) => each.result !== action),
    { name, result: action },
  ]);
  registry.set(action, arg);
};

/** The connection settings, saved to local storage when they change. */
export const connectionSettings = Atom.writable(
  () => loadConnectionSettings(),
  (ctx, settings: ConnectionSettings) => {
    saveConnectionSettings(settings);
    ctx.setSelf(settings);
  },
).pipe(Atom.keepAlive);

const disconnected = (error: string): ConnectionState =>
  ConnectionState.Disconnected({ error });

function settingsError(settings: ConnectionSettings): string | null {
  if (!settings.host || !settings.port) {
    return "Connection settings are incomplete. Please configure host and port.";
  }

  if (!settings.token) {
    return "A key is required. Please configure your key in connection settings.";
  }

  return null;
}

const bridgeLayer = (settings: ConnectionSettings, token: string) =>
  SystemBridgeWebSocket.layer({
    host: settings.host,
    port: settings.port,
    secure: settings.ssl,
    token: Redacted.make(token),
  }).pipe(Layer.provide(webSocket));

/**
 * Opens the socket and checks the token with a settings request. Emits the
 * connected socket, then a disconnected state and a failure when it closes,
 * so the caller can retry.
 */
const connect = (settings: ConnectionSettings, token: string) =>
  Stream.unwrap(
    Effect.gen(function* () {
      const context = yield* Layer.build(bridgeLayer(settings, token));

      const socket = Context.get(context, SystemBridgeWebSocket);

      yield* socket.getSettings;

      const closed = Stream.fromEffect(Effect.flip(socket.closed)).pipe(
        Stream.flatMap((error) =>
          Stream.make(disconnected(error.message)).pipe(
            Stream.concat(Stream.fail(error)),
          ),
        ),
      );

      return Stream.succeed<ConnectionState>(
        ConnectionState.Connected({ socket }),
      ).pipe(Stream.concat(closed));
    }),
  );

/** The live connection, retried a few times before giving up. */
export const connection = Atom.make((get): Stream.Stream<ConnectionState> => {
  const settings = get(connectionSettings);

  // Opened with a one-time pairing code: trade it for this browser's own key
  // and keep it, which connects again with it
  const code = takePairCode();

  if (code !== null && settings.host && settings.port) {
    return Stream.fromEffect(
      pairWithCode(settings, code).pipe(
        Effect.tap((token) =>
          Effect.sync(() =>
            get.set(connectionSettings, { ...settings, token }),
          ),
        ),
        Effect.andThen(Effect.never),
        Effect.catch((error) => Effect.succeed(disconnected(error.message))),
      ),
    );
  }

  const invalid = settingsError(settings);

  if (invalid !== null || !settings.token) {
    return Stream.make(disconnected(invalid ?? "A key is required."));
  }

  return connect(settings, settings.token).pipe(
    Stream.catchTag("AuthenticationError", (error) =>
      Stream.make(disconnected(errorMessage(error))),
    ),
    Stream.retry(
      Schedule.max([
        Schedule.spaced(RETRY_DELAY),
        Schedule.recurs(MAX_RETRIES),
      ]),
    ),
    Stream.catch((error) =>
      Stream.make(
        disconnected(
          `Failed to connect after ${MAX_RETRIES} attempts: ${errorMessage(error)}`,
        ),
      ),
    ),
  );
}).pipe(Atom.keepAlive);

export const connectionStatus = Atom.make((get): ConnectionStatus => {
  const state = AsyncResult.getOrElse(get(connection), () => undefined);

  if (state === undefined) return { isConnected: false, error: null };

  return ConnectionState.$match(state, {
    Connected: (): ConnectionStatus => ({ isConnected: true, error: null }),
    Disconnected: ({ error }): ConnectionStatus => ({
      isConnected: false,
      error,
    }),
  });
});

/** Reconnects with the current settings. */
export function retryConnection(): void {
  registry.refresh(connection);
}

/**
 * Checks the settings can reach System Bridge and the key works, then saves
 * them, which reconnects.
 */
export const testConnection = Atom.fn(
  (input: { settings: ConnectionSettings; token: string }, get) =>
    Effect.gen(function* () {
      yield* Effect.gen(function* () {
        const bridge = yield* SystemBridgeWebSocket;

        yield* bridge.getSettings;
      }).pipe(Effect.provide(bridgeLayer(input.settings, input.token)));

      get.set(connectionSettings, input.settings);
    }),
);

const connected = (
  state: ConnectionState,
): Effect.Effect<Socket, ConnectionError> =>
  ConnectionState.$match(state, {
    Connected: ({ socket }) => Effect.succeed(socket),
    Disconnected: ({ error }) =>
      Effect.fail(new ConnectionError({ message: error })),
  });

/** The connected socket, failing when there isn't one. */
export const socket = (get: Atom.AtomContext) =>
  get.result(connection).pipe(Effect.flatMap(connected));

export const fnSocket = (get: Atom.FnContext) =>
  get.result(connection).pipe(Effect.flatMap(connected));

/**
 * The module data so far, and which modules have answered. A module that
 * answered without data, or timed out, isn't reported on this system.
 */
export interface ModuleState {
  readonly data: ModulesData;
  readonly settled: ReadonlySet<ModuleName>;
}

const noModules: ModuleState = { data: {}, settled: new Set() };

/** One module's data, or that it settled without any. */
type ModuleEvent = Data.TaggedEnum<{
  Data: { readonly update: ModuleDataUpdate };
  Missing: { readonly module: ModuleName };
}>;

const ModuleEvent = Data.taggedEnum<ModuleEvent>();

const applyEvent = (state: ModuleState, event: ModuleEvent): ModuleState =>
  ModuleEvent.$match(event, {
    Data: ({ update }): ModuleState => ({
      data: Struct.assign(state.data, { [update.module]: update.data }),
      settled: new Set(state.settled).add(update.module),
    }),
    Missing: ({ module }): ModuleState => ({
      data: state.data,
      settled: new Set(state.settled).add(module),
    }),
  });

/**
 * Every module's data, kept up to date by the backend's data listener. Each
 * module is asked for on its own, so a page shows as soon as its module
 * answers, and one that never reports, such as Discord when it isn't
 * running, holds up nothing else.
 */
export const moduleData = Atom.make((get) =>
  Stream.unwrap(
    Effect.gen(function* () {
      const bridge = yield* socket(get);

      yield* bridge.registerDataListener(ModuleName.literals);

      const initial = Stream.fromIterable(ModuleName.literals).pipe(
        Stream.mapEffect(
          (module) =>
            bridge.getData([module]).pipe(
              Effect.map((data) =>
                Option.match(
                  decodeModuleUpdate({ module, data: data[module] }),
                  {
                    onNone: () => ModuleEvent.Missing({ module }),
                    onSome: (update) => ModuleEvent.Data({ update }),
                  },
                ),
              ),
              Effect.catch(() =>
                Effect.succeed(ModuleEvent.Missing({ module })),
              ),
            ),
          { concurrency: "unbounded" },
        ),
      );

      const updates = bridge.updates.pipe(
        Stream.map((update) => ModuleEvent.Data({ update })),
      );

      return Stream.merge(initial, updates).pipe(
        Stream.scan(() => noModules, applyEvent),
      );
    }),
  ),
).pipe(Atom.keepAlive);

const decodeModuleUpdate = Schema.decodeUnknownOption(ModuleDataUpdate);

/** The latest module state, kept through reconnects. */
export const moduleState = Atom.make((get): ModuleState =>
  AsyncResult.getOrElse(get(moduleData), () => noModules),
);

/** The latest module data, kept through reconnects. */
export const latestModuleData = Atom.make(
  (get): ModulesData => get(moduleState).data,
);

/**
 * The backend's settings, kept up to date with changes from any client, so a
 * page never saves over another tab's changes with a stale copy.
 */
export const settings = Atom.make((get) =>
  Stream.unwrap(
    socket(get).pipe(
      Effect.map((bridge) =>
        Stream.merge(
          Stream.fromEffect(bridge.getSettings),
          bridge.settingsChanges,
        ),
      ),
    ),
  ),
).pipe(Atom.keepAlive);

export const diskMounts = Atom.make((get) =>
  socket(get).pipe(Effect.flatMap((bridge) => bridge.getDiskMounts)),
);

export const commandPrefabs = Atom.make((get) =>
  socket(get).pipe(Effect.flatMap((bridge) => bridge.getCommandPrefabs)),
);

export const updateSettings = Atom.fn((next: Settings, get) =>
  fnSocket(get).pipe(
    Effect.flatMap((bridge) => bridge.updateSettings(next)),
    Effect.tap(() => Effect.sync(() => get.refresh(settings))),
  ),
);

/** One change to the command allowlist. */
export type CommandChange =
  | {
      readonly kind: "add" | "update";
      readonly command: SettingsCommandDefinition;
    }
  | { readonly kind: "remove"; readonly id: string };

/**
 * Adds, changes or removes one command, leaving the rest as the backend has
 * them. The new settings arrive through `settings` like any other change.
 */
export const changeCommand = Atom.fn((change: CommandChange, get) =>
  fnSocket(get).pipe(
    Effect.flatMap((bridge) => {
      switch (change.kind) {
        case "add":
          return bridge.addCommand(change.command);
        case "update":
          return bridge.updateCommand(change.command);
        case "remove":
          return bridge.removeCommand(change.id);
      }
    }),
  ),
);

/** Checks the directory exists, then adds it to the media settings. */
export const addMediaDirectory = Atom.fn(
  (directory: SettingsMediaDirectory, get) =>
    Effect.gen(function* () {
      const bridge = yield* fnSocket(get);

      if (!(yield* bridge.validateDirectory(directory.path))) {
        return yield* new BadRequestError({
          message: "Directory does not exist or is not accessible.",
        });
      }

      const current = yield* get.result(settings);

      yield* bridge.updateSettings(
        Struct.assign(current, {
          media: { directories: [...current.media.directories, directory] },
        }),
      );

      get.refresh(settings);
    }),
);

/**
 * Keeps the web client's own theme document on the host, or drops it with
 * an empty string, leaving the other settings as they are.
 */
export const saveTheme = Atom.fn((theme: string, get) =>
  Effect.gen(function* () {
    const bridge = yield* fnSocket(get);
    const current = yield* get.result(settings);

    yield* bridge.updateSettings(Struct.assign(current, { theme }));

    get.refresh(settings);
  }),
);

/**
 * Where the Discord connection is up to. Changes only when it connects,
 * disconnects, signs in or fails, so the setup below re-reads at those
 * moments.
 */
const discordProgress = Atom.make((get): string => {
  const discord = get(latestModuleData).discord;

  return `${String(discord?.connected)}:${String(discord?.authenticated)}:${discord?.error ?? ""}`;
});

/** How far Discord is set up, kept current as the connection changes. */
export const discordSetup = Atom.make((get) => {
  get(discordProgress);

  return socket(get).pipe(Effect.flatMap((bridge) => bridge.getDiscordSetup));
});

/** Saves the Discord application to authorize as. */
export const updateDiscordSetup = Atom.fn(
  (credentials: { clientId: string; clientSecret: string }, get) =>
    fnSocket(get).pipe(
      Effect.flatMap((bridge) =>
        bridge.updateDiscordSetup({
          clientId: credentials.clientId,
          clientSecret: Redacted.make(credentials.clientSecret),
        }),
      ),
      Effect.tap(() => Effect.sync(() => get.refresh(discordSetup))),
    ),
);

export const sendNotification = Atom.fn((notification: Notification, get) =>
  fnSocket(get).pipe(
    Effect.flatMap((bridge) => bridge.sendNotification(notification)),
  ),
);

export const open = Atom.fn((target: OpenTarget, get) =>
  fnSocket(get).pipe(Effect.flatMap((bridge) => bridge.open(target))),
);

/** Puts text on the computer's clipboard. */
export const setClipboard = Atom.fn((text: string, get) =>
  fnSocket(get).pipe(Effect.flatMap((bridge) => bridge.setClipboard({ text }))),
);

/** Reads the text on the computer's clipboard. */
export const getClipboard = Atom.fn((_: undefined, get) =>
  fnSocket(get).pipe(Effect.flatMap((bridge) => bridge.getClipboard)),
);

/**
 * Which backend presses keys and moves the pointer, or why none can. Refresh
 * it to check again. On GNOME and KDE the first check asks the person at the
 * computer to allow remote control.
 */
export const inputStatus = Atom.make((get) =>
  socket(get).pipe(Effect.flatMap((bridge) => bridge.getInputStatus)),
);

/**
 * Sends keys or pointer input as it happens. Each call runs on its own, so a
 * quick run of moves never cancels one still on its way, as setting an
 * `Atom.fn` again would. Rejects with why it failed.
 */
export const sendInput = (
  send: (bridge: Socket) => Effect.Effect<void, BridgeError>,
): Promise<void> =>
  Effect.runPromise(
    AtomRegistry.getResult(registry, connection).pipe(
      Effect.flatMap(connected),
      Effect.flatMap(send),
      Effect.mapError((error) => new Error(errorMessage(error))),
    ),
  );

/** Sets an audio device's volume or mute, or makes it the default, one atom per device. */
export const audioControl = Atom.family((id: string) =>
  Atom.fn((control: Omit<AudioControl, "id">, get) =>
    fnSocket(get).pipe(
      Effect.flatMap((bridge) => bridge.audioControl({ ...control, id })),
    ),
  ),
);

/** Something to do to a paired Bluetooth device. */
export type BluetoothAction = "connect" | "disconnect" | "forget";

/** Connects, disconnects or forgets a paired device, one atom per address. */
export const bluetoothAction = Atom.family((address: string) =>
  Atom.fn((action: BluetoothAction, get) =>
    fnSocket(get).pipe(
      Effect.flatMap((bridge) => {
        switch (action) {
          case "connect":
            return bridge.bluetoothConnect({ address });
          case "disconnect":
            return bridge.bluetoothDisconnect({ address });
          case "forget":
            return bridge.bluetoothForget({ address });
        }
      }),
    ),
  ),
);

/** Sets one of a camera's controls, one atom per set of controls, keyed by the
 * camera's id and the set's name. */
export const cameraControl = Atom.family((_key: string) =>
  Atom.fn((control: CameraControlRequest, get) =>
    fnSocket(get).pipe(
      Effect.flatMap((bridge) => bridge.cameraControl(control)),
    ),
  ),
);

/** The size each camera takes pictures at, null for its current size. */
export const cameraCaptureSize = Atom.family((_id: string) =>
  Atom.make<CameraSize | null>(null),
);

/** Takes a picture with a camera at its chosen size, one atom per camera,
 * holding the last one. */
export const cameraCapture = Atom.family((id: string) =>
  Atom.fn((_: undefined, get) => {
    // Read without depending on it, so choosing a size doesn't take a picture
    const size = get.registry.get(cameraCaptureSize(id));

    return fnSocket(get).pipe(
      Effect.flatMap((bridge) =>
        bridge.cameraCapture(
          size === null
            ? { id }
            : { id, width: size.width, height: size.height },
        ),
      ),
    );
  }),
);

/** Switches the power profile, to one of the system data's `power_profiles`. */
export const setPowerProfile = Atom.fn((profile: string, get) =>
  fnSocket(get).pipe(
    Effect.flatMap((bridge) => bridge.setPowerProfile({ profile })),
  ),
);

/** Keeps the system awake, optionally for `duration` seconds, or lets it idle. */
export const setKeepAwake = Atom.fn((request: KeepAwakeRequest, get) =>
  fnSocket(get).pipe(Effect.flatMap((bridge) => bridge.setKeepAwake(request))),
);

/** Turns the Bluetooth adapter on or off. */
export const setBluetoothPower = Atom.fn((powered: boolean, get) =>
  fnSocket(get).pipe(
    Effect.flatMap((bridge) => bridge.bluetoothSetPower({ powered })),
  ),
);

/**
 * Why the Bluetooth actions that failed last time failed: turning the adapter
 * on or off, and each listed device's. Takes the addresses joined with
 * newlines, so the family can cache it.
 */
export const bluetoothFailures = Atom.family((addresses: string) =>
  Atom.make((get) =>
    [
      get(setBluetoothPower),
      ...addresses
        .split("\n")
        .filter((address) => address.length > 0)
        .map((address) => get(bluetoothAction(address))),
    ].flatMap(failureMessage),
  ),
);

/** Changes a Discord setting or the call, one atom per control, so using one
 * never hides that another was refused. */
export const discordControl = Atom.family((_key: string) =>
  Atom.fn((control: DiscordControl, get) =>
    fnSocket(get).pipe(
      Effect.flatMap((bridge) => bridge.discordControl(control)),
    ),
  ),
);

/**
 * How each of these Discord controls' last change went, by key. Takes the keys
 * joined with newlines, so the family can cache it.
 */
export const discordResults = Atom.family((keys: string) =>
  Atom.make(
    (get) =>
      new Map(
        keys
          .split("\n")
          .filter((key) => key.length > 0)
          .map((key) => [key, get(discordControl(key))] as const),
      ),
  ),
);

/** Sets a display's brightness or power state, one atom per display. */
export const displayControl = Atom.family((id: string) =>
  Atom.fn((control: Omit<DisplayControl, "id">, get) =>
    fnSocket(get).pipe(
      Effect.flatMap((bridge) => bridge.displayControl({ ...control, id })),
    ),
  ),
);

export const mediaControl = Atom.fn((control: MediaControl, get) =>
  fnSocket(get).pipe(Effect.flatMap((bridge) => bridge.mediaControl(control))),
);

/** Something to do to a window. */
export type WindowAction = Data.TaggedEnum<{
  close: NoFields;
  focus: NoFields;
  kill: NoFields;
  move: { readonly workspace: string };
  set: { readonly settings: Omit<HyprlandSetWindowRequest, "id"> };
  state: { readonly state: Omit<DesktopWindowStateRequest, "id"> };
}>;

export const WindowAction = Data.taggedEnum<WindowAction>();

/** Focuses, closes, moves or changes a window, one atom per window. */
export const windowAction = Atom.family((id: string) =>
  Atom.fn((action: WindowAction, get) =>
    fnSocket(get).pipe(
      Effect.flatMap((bridge) =>
        WindowAction.$match(action, {
          close: () => bridge.desktopCloseWindow({ id }),
          focus: () => bridge.desktopFocusWindow({ id }),
          kill: () => bridge.hyprlandKillWindow({ id }),
          move: ({ workspace }) => bridge.hyprlandMoveWindow({ id, workspace }),
          set: ({ settings }) => bridge.hyprlandSetWindow({ ...settings, id }),
          state: ({ state }) => bridge.desktopSetWindowState({ ...state, id }),
        }),
      ),
    ),
  ),
);

/** Shows and focuses a workspace, one atom per workspace. */
export const focusWorkspace = Atom.family((id: string) =>
  Atom.fn((_: undefined, get) =>
    fnSocket(get).pipe(
      Effect.flatMap((bridge) => bridge.desktopFocusWorkspace({ id })),
    ),
  ),
);

/** Something to do to a workspace on Hyprland. */
export type WorkspaceAction = Data.TaggedEnum<{
  rename: { readonly name: string };
  move: { readonly display: string };
}>;

export const WorkspaceAction = Data.taggedEnum<WorkspaceAction>();

/** Renames a workspace or moves it to a display, one atom per workspace. */
export const workspaceAction = Atom.family((id: string) =>
  Atom.fn((action: WorkspaceAction, get) =>
    fnSocket(get).pipe(
      Effect.flatMap((bridge) =>
        WorkspaceAction.$match(action, {
          rename: ({ name }) => bridge.hyprlandRenameWorkspace({ id, name }),
          move: ({ display }) => bridge.hyprlandMoveWorkspace({ id, display }),
        }),
      ),
    ),
  ),
);

/** Switches Hyprland's binds to a submap, or the default with an empty name. */
export const setHyprlandSubmap = Atom.fn((name: string, get) =>
  fnSocket(get).pipe(
    Effect.flatMap((bridge) =>
      bridge.hyprlandSetSubmap(name === "" ? {} : { name }),
    ),
  ),
);

/** Sets a Hyprland config option, one atom per option. */
export const setHyprlandOption = Atom.family((name: string) =>
  Atom.fn((value: boolean | number, get) =>
    fnSocket(get).pipe(
      Effect.flatMap((bridge) => bridge.hyprlandSetOption({ name, value })),
    ),
  ),
);

/** A Hyprland query or action from the tools card, by what it needs. */
export type HyprlandTool = Data.TaggedEnum<{
  getOption: { readonly name: string };
  setOption: { readonly name: string; readonly value: string };
  cursor: NoFields;
  moveCursor: { readonly x: number; readonly y: number };
  log: NoFields;
  event: { readonly name: string };
  exec: { readonly command: string };
  raw: { readonly dispatch: string };
  eval: { readonly code: string };
}>;

export const HyprlandTool = Data.taggedEnum<HyprlandTool>();

/** Runs a Hyprland tool, with what it read or did as text for the page. */
export const hyprlandTool = Atom.fn((tool: HyprlandTool, get) =>
  fnSocket(get).pipe(
    Effect.flatMap((bridge): Effect.Effect<string, BridgeError> =>
      HyprlandTool.$match(tool, {
        getOption: ({ name }) =>
          bridge
            .hyprlandGetOption({ name })
            .pipe(Effect.map((option) => JSON.stringify(option, null, 2))),
        setOption: ({ name, value }) =>
          bridge
            .hyprlandSetOption({ name, value })
            .pipe(Effect.as(`Set ${name} until the config reloads`)),
        cursor: () =>
          bridge.hyprlandGetCursorPosition.pipe(
            Effect.map((position) => `${position.x}, ${position.y}`),
          ),
        moveCursor: ({ x, y }) =>
          bridge
            .hyprlandMoveCursor({ x, y })
            .pipe(Effect.as(`Moved the pointer to ${x}, ${y}`)),
        log: () =>
          bridge.hyprlandGetLog.pipe(Effect.map((log) => log.lines.join("\n"))),
        event: ({ name }) =>
          bridge.hyprlandSendEvent({ name }).pipe(Effect.as(`Sent ${name}`)),
        exec: ({ command }) =>
          bridge.hyprlandExec({ command }).pipe(Effect.as("Ran the command")),
        raw: ({ dispatch }) =>
          bridge
            .hyprlandDispatchRaw({ dispatch })
            .pipe(Effect.as("Ran the dispatch")),
        eval: ({ code }) =>
          bridge.hyprlandEval({ code }).pipe(Effect.as("Ran the Lua")),
      }),
    ),
  ),
);

/** A custom event from Hyprland, and when it arrived. */
export interface ReceivedHyprlandEvent extends HyprlandEvent {
  readonly received: number;
}

const HYPRLAND_EVENTS_KEPT = 10;

/** The latest custom events from Hyprland's event dispatcher, newest first. */
export const hyprlandEvents = Atom.make((get) =>
  Stream.unwrap(
    socket(get).pipe(
      Effect.map((bridge) =>
        bridge.hyprlandEvents.pipe(
          Stream.scan(
            (): readonly ReceivedHyprlandEvent[] => [],
            (events, event) =>
              [{ data: event.data, received: Date.now() }, ...events].slice(
                0,
                HYPRLAND_EVENTS_KEPT,
              ),
          ),
        ),
      ),
    ),
  ),
).pipe(Atom.keepAlive);

/** Something that happened to a notification System Bridge sent. */
export type NotificationHappening = Data.TaggedEnum<{
  Sent: NoFields;
  Clicked: { readonly action: string };
  Closed: { readonly reason: string };
}>;

export const NotificationHappening = Data.taggedEnum<NotificationHappening>();

/** A notification sent while the page was open, and what happened to it. */
export interface FollowedNotification {
  readonly id: number;
  readonly title: string;
  readonly message: string;
  readonly buttons: readonly NotificationButton[];
  /** Oldest first. */
  readonly happened: readonly NotificationHappening[];
  readonly updated: number;
}

const NOTIFICATIONS_KEPT = 20;

const happening = (event: NotificationEvent): NotificationHappening => {
  if (event.action !== undefined) {
    return NotificationHappening.Clicked({ action: event.action });
  }

  if (event.reason !== undefined) {
    return NotificationHappening.Closed({ reason: event.reason });
  }

  return NotificationHappening.Sent();
};

const followNotification = (
  notifications: readonly FollowedNotification[],
  event: NotificationEvent,
): readonly FollowedNotification[] => {
  const happened = happening(event);
  const updated = Date.now();

  if (NotificationHappening.$is("Sent")(happened)) {
    return [
      {
        id: event.id,
        title: event.title ?? "",
        message: event.message ?? "",
        buttons: event.buttons ?? [],
        happened: [happened],
        updated,
      },
      ...notifications,
    ].slice(0, NOTIFICATIONS_KEPT);
  }

  // One sent before the page opened, or with an id of 0, can't be matched.
  // The daemon can reuse ids, so it's the newest with this one.
  const index = notifications.findIndex(
    (notification) => notification.id !== 0 && notification.id === event.id,
  );

  return notifications.map((notification, at) =>
    at === index
      ? {
          ...notification,
          happened: [...notification.happened, happened],
          updated,
        }
      : notification,
  );
};

/**
 * The notifications System Bridge sent while the page was open, whoever sent
 * them, and what happened to each, newest first.
 */
export const recentNotifications = Atom.make((get) =>
  Stream.unwrap(
    socket(get).pipe(
      Effect.map((bridge) =>
        bridge.notificationEvents.pipe(
          Stream.scan(
            (): readonly FollowedNotification[] => [],
            followNotification,
          ),
        ),
      ),
    ),
  ),
).pipe(Atom.keepAlive);

/** Ends a process, by its id, one atom per process. */
export const killProcess = Atom.family((id: number) =>
  Atom.fn((force: boolean, get) =>
    fnSocket(get).pipe(
      Effect.flatMap((bridge) => bridge.killProcess({ id, force })),
    ),
  ),
);

/** Switches to a keyboard layout, one atom per layout. */
export const setKeyboardLayout = Atom.family((layout: string) =>
  Atom.fn((_: undefined, get) =>
    fnSocket(get).pipe(
      Effect.flatMap((bridge) => bridge.desktopSetKeyboardLayout({ layout })),
    ),
  ),
);

/** Triggers a Hyprland global shortcut, one atom per shortcut. */
export const runGlobalShortcut = Atom.family((name: string) =>
  Atom.fn((_: undefined, get) =>
    fnSocket(get).pipe(
      Effect.flatMap((bridge) => bridge.hyprlandRunGlobalShortcut({ name })),
    ),
  ),
);

export const reloadHyprlandConfig = Atom.fn((_: undefined, get) =>
  fnSocket(get).pipe(Effect.flatMap((bridge) => bridge.hyprlandReloadConfig)),
);

/** Runs a dispatcher that takes no direction on the focused window. */
export const hyprlandDispatch = Atom.family((dispatcher: HyprlandDispatcher) =>
  Atom.fn((_: undefined, get) =>
    fnSocket(get).pipe(
      Effect.flatMap((bridge) => bridge.hyprlandDispatch({ dispatcher })),
    ),
  ),
);

/** The dispatchers that take a direction. */
export type HyprlandDirectionalDispatcher = "move_focus" | "swap_window";

/** Runs a dispatcher towards a direction, one atom per pair. */
export const hyprlandDispatchTowards = Atom.family(
  (dispatcher: HyprlandDirectionalDispatcher) =>
    Atom.family((direction: HyprlandDirection) =>
      Atom.fn((_: undefined, get) =>
        fnSocket(get).pipe(
          Effect.flatMap((bridge) =>
            bridge.hyprlandDispatch({ dispatcher, direction }),
          ),
        ),
      ),
    ),
);

/** Opens, closes or toggles the Omarchy menu at a route, one atom per route. */
export const omarchyMenu = Atom.family((id: string) =>
  Atom.fn((action: OmarchyAction, get) =>
    fnSocket(get).pipe(
      Effect.flatMap((bridge) => bridge.omarchyMenu({ id, action })),
    ),
  ),
);

/** Closes the Omarchy menu, whichever route is open. */
export const closeOmarchyMenu = Atom.fn((_: undefined, get) =>
  fnSocket(get).pipe(
    Effect.flatMap((bridge) => bridge.omarchyMenu({ action: "close" })),
  ),
);

/** Opens, closes or toggles an Omarchy shell panel, one atom per panel. */
export const omarchyPanel = Atom.family((id: string) =>
  Atom.fn((action: OmarchyAction, get) =>
    fnSocket(get).pipe(
      Effect.flatMap((bridge) => bridge.omarchyPanel({ id, action })),
    ),
  ),
);

/**
 * Why the Hyprland and Omarchy actions that failed last time failed:
 * reloading the config, the dispatchers, and each listed menu and panel's.
 * Takes the menu and panel ids listed, as `menu:<id>` and `panel:<id>` joined
 * with newlines, so the family can cache it.
 */
export const desktopFailures = Atom.family((ids: string) =>
  Atom.make((get) => [
    ...failureMessage(get(reloadHyprlandConfig)),
    ...HyprlandDispatcher.literals.flatMap((dispatcher) =>
      dispatcher === "move_focus" || dispatcher === "swap_window"
        ? HyprlandDirection.literals.flatMap((direction) =>
            failureMessage(get(hyprlandDispatchTowards(dispatcher)(direction))),
          )
        : failureMessage(get(hyprlandDispatch(dispatcher))),
    ),
    ...failureMessage(get(closeOmarchyMenu)),
    ...failureMessage(get(setHyprlandSubmap)),
    ...get(rowFailures("desktop")),
    ...ids
      .split("\n")
      .filter((id) => id.length > 0)
      .flatMap((id) =>
        failureMessage(
          get(
            id.startsWith("menu:")
              ? omarchyMenu(id.slice("menu:".length))
              : omarchyPanel(id.slice("panel:".length)),
          ),
        ),
      ),
  ]),
);

/**
 * Runs one of a services item's actions, one atom per action. Takes the
 * provider, item and action ids joined with newlines, so the family can
 * cache it.
 */
export const serviceAction = Atom.family((key: string) =>
  Atom.fn((_: undefined, get) => {
    const [provider = "", item = "", action = ""] = key.split("\n");

    return fnSocket(get).pipe(
      Effect.flatMap((bridge) =>
        bridge.serviceAction({ provider, item, action }),
      ),
    );
  }),
);

/**
 * How each services item's last action went, whichever client ran it, keyed
 * by its provider and item ids joined with a newline.
 */
export const serviceActionResults = Atom.make((get) =>
  Stream.unwrap(
    socket(get).pipe(
      Effect.map((bridge) =>
        bridge.serviceActionResults.pipe(
          Stream.scan(
            (): ReadonlyMap<string, ServiceActionResult> => new Map(),
            (results, result) =>
              new Map(results).set(
                `${result.provider}\n${result.item}`,
                result,
              ),
          ),
        ),
      ),
    ),
  ),
).pipe(Atom.keepAlive);

/** Runs an allowlisted command, one atom per command. */
export const executeCommand = Atom.family((commandID: string) =>
  Atom.fn((_: undefined, get) =>
    fnSocket(get).pipe(
      Effect.flatMap((bridge) => bridge.executeCommand(commandID)),
    ),
  ),
);

/**
 * The execution state of each listed command, keyed by command ID. Takes the
 * IDs joined with newlines, so the family can cache it.
 */
export const commandExecutions = Atom.family((commandIDs: string) =>
  Atom.make(
    (get) =>
      new Map(
        commandIDs
          .split("\n")
          .filter((id) => id.length > 0)
          .map((id) => [id, get(executeCommand(id))] as const),
      ),
  ),
);
