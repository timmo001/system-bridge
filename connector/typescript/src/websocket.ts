import {
  Context,
  Deferred,
  Duration,
  Effect,
  Layer,
  Match,
  MutableHashMap,
  Option,
  Predicate,
  PubSub,
  Random,
  Redacted,
  Ref,
  Result,
  Schema,
  Stream,
} from "effect";
import * as Socket from "effect/socket/Socket";
import { websocketUrl, type ConnectionOptions } from "./connection.js";
import {
  AuthenticationError,
  BadRequestError,
  ConnectionError,
  DataMissingError,
  DecodeError,
  RequestTimeoutError,
} from "./errors.js";
import {
  CameraPicture,
  ClipboardText,
  CommandPrefab,
  Diagnostics,
  DiskMountsResponse,
  HyprlandCursorPosition,
  HyprlandEvent,
  HyprlandLog,
  HyprlandOptionValue,
  InputStatus,
  MetricHistory,
  ModuleDataUpdate,
  type ModuleName,
  ModulesData,
  PowerStateEvent,
  ServiceActionResult,
} from "./generated/modules.js";
import {
  AudioControl,
  BluetoothDeviceRequest,
  BluetoothPowerRequest,
  CameraCaptureRequest,
  CameraControlRequest,
  ClipboardTextRequest,
  CommandIdRequest,
  CommandRequest,
  CommandResult,
  DesktopKeyboardLayoutRequest,
  DesktopWindowRequest,
  DesktopWindowStateRequest,
  DesktopWorkspaceRequest,
  Directory,
  DirectoryRequest,
  DiscordControl,
  DiscordSetup,
  DiscordSetupRequest,
  DisplayControl,
  Empty,
  type EventType,
  FileDetails,
  FileInfo,
  GetFilesRequest,
  HistoryRequest,
  HyprlandDispatchRawRequest,
  HyprlandDispatchRequest,
  HyprlandEvalRequest,
  HyprlandExecRequest,
  HyprlandGlobalShortcutRequest,
  HyprlandMoveCursorRequest,
  HyprlandMoveWindowRequest,
  HyprlandMoveWorkspaceRequest,
  HyprlandOptionNameRequest,
  HyprlandOptionRequest,
  HyprlandRenameWorkspaceRequest,
  HyprlandSendEventRequest,
  HyprlandSetWindowRequest,
  HyprlandSubmapRequest,
  KeepAwakeRequest,
  KeyboardKeypress,
  KeyboardText,
  MediaAction,
  MediaControl,
  MediaDirectory,
  ModulesRequest,
  MouseButton,
  MouseClick,
  MouseMove,
  MouseScroll,
  Notification,
  NotificationDismissRequest,
  NotificationEvent,
  NotificationPressRequest,
  NotificationSent,
  OmarchyMenuRequest,
  OmarchyPanelRequest,
  ProcessKillRequest,
  OpenTarget,
  PathRequest,
  PowerProfileRequest,
  type ResponseType,
  ServiceActionRequest,
  Settings,
  SettingsCommandDefinition,
  ValidateDirectoryResult,
  WebSocketResponse,
} from "./protocol.js";

const isMediaAction = Schema.is(MediaAction);

export type WebSocketError =
  | ConnectionError
  | AuthenticationError
  | BadRequestError
  | RequestTimeoutError
  | DecodeError;

export interface WebSocketOptions extends ConnectionOptions {
  /** How long to wait for a reply to a request. Defaults to 8 seconds. */
  readonly requestTimeout?: Duration.Input;
  /**
   * How long `getData` waits for the backend to answer for every module.
   * Modules it has no data for are answered at once, so this only applies
   * when it doesn't reply at all. Defaults to 10 seconds.
   */
  readonly dataTimeout?: Duration.Input;
  /** How long to wait for the socket to open. Defaults to 10 seconds. */
  readonly openTimeout?: Duration.Input;
}

export type PowerAction =
  "hibernate" | "lock" | "logout" | "restart" | "shutdown" | "sleep";

export interface Interface {
  /** Module data pushed by the backend after `registerDataListener`. */
  readonly updates: Stream.Stream<ModuleDataUpdate>;
  /** Fails with a `ConnectionError` once the socket stops. */
  readonly closed: Effect.Effect<never, ConnectionError>;
  readonly getData: (
    modules: ReadonlyArray<ModuleName>,
  ) => Effect.Effect<ModulesData, WebSocketError | DataMissingError>;
  readonly registerDataListener: (
    modules: ReadonlyArray<ModuleName>,
  ) => Effect.Effect<void, WebSocketError>;
  readonly unregisterDataListener: Effect.Effect<void, WebSocketError>;
  /**
   * Graph readings from up to the last 24 hours. `since`, in Unix
   * milliseconds, keeps only those taken after it, and `modules` only those
   * modules' readings.
   */
  readonly getHistory: (
    request?: HistoryRequest,
  ) => Effect.Effect<MetricHistory, WebSocketError>;
  /**
   * The app's diagnostics, curated so they're safe to share: each module's
   * failures, a settings summary and recent warnings and errors.
   */
  readonly getDiagnostics: Effect.Effect<Diagnostics, WebSocketError>;
  readonly getDirectories: Effect.Effect<
    ReadonlyArray<MediaDirectory>,
    WebSocketError
  >;
  readonly getDirectory: (
    base: string,
  ) => Effect.Effect<Directory, WebSocketError>;
  readonly getFiles: (
    request: GetFilesRequest,
  ) => Effect.Effect<ReadonlyArray<FileInfo>, WebSocketError>;
  readonly getFile: (
    path: string,
  ) => Effect.Effect<FileDetails, WebSocketError>;
  readonly getDiskMounts: Effect.Effect<DiskMountsResponse, WebSocketError>;
  readonly getSettings: Effect.Effect<Settings, WebSocketError>;
  readonly updateSettings: (
    settings: Settings,
  ) => Effect.Effect<Settings, WebSocketError>;
  readonly validateDirectory: (
    path: string,
  ) => Effect.Effect<boolean, WebSocketError>;
  /**
   * The settings each time any client changes them, so a page can show
   * another client's changes before saving over them.
   */
  readonly settingsChanges: Stream.Stream<Settings>;
  /**
   * Custom events from Hyprland's event dispatcher, such as a bind to
   * `hl.dsp.event("dock")`. Only sent after `registerDataListener` for the
   * desktop module.
   */
  readonly hyprlandEvents: Stream.Stream<HyprlandEvent>;
  /** Each change just before the host sleeps or shuts down, and again when it wakes. */
  readonly powerStateChanges: Stream.Stream<PowerStateEvent>;
  /** Adds one command to the allowlist, leaving the others as they are. */
  readonly addCommand: (
    command: SettingsCommandDefinition,
  ) => Effect.Effect<Settings, WebSocketError>;
  /** Changes one saved command, failing if another client removed it. */
  readonly updateCommand: (
    command: SettingsCommandDefinition,
  ) => Effect.Effect<Settings, WebSocketError>;
  /** Removes one command from the allowlist. */
  readonly removeCommand: (
    id: string,
  ) => Effect.Effect<Settings, WebSocketError>;
  /** The ready-made commands, and whether each can run on the backend's system. */
  readonly getCommandPrefabs: Effect.Effect<
    ReadonlyArray<CommandPrefab>,
    WebSocketError
  >;
  /** Runs an allowlisted command and waits for it to finish. */
  readonly executeCommand: (
    commandID: string,
  ) => Effect.Effect<CommandResult, WebSocketError>;
  /** Runs one of a services item's actions and waits for it to finish. */
  readonly serviceAction: (
    request: ServiceActionRequest,
  ) => Effect.Effect<ServiceActionResult, WebSocketError>;
  /** How every service action went, whichever client ran it. */
  readonly serviceActionResults: Stream.Stream<ServiceActionResult>;
  readonly keyboardKeypress: (
    keypress: KeyboardKeypress,
  ) => Effect.Effect<void, WebSocketError>;
  readonly keyboardText: (
    text: KeyboardText,
  ) => Effect.Effect<void, WebSocketError>;
  /** Moves the pointer by an amount, in pixels. */
  readonly mouseMove: (move: MouseMove) => Effect.Effect<void, WebSocketError>;
  readonly mouseClick: (
    click: MouseClick,
  ) => Effect.Effect<void, WebSocketError>;
  /** Holds a mouse button down or releases it, to drag. */
  readonly mouseButton: (
    button: MouseButton,
  ) => Effect.Effect<void, WebSocketError>;
  readonly mouseScroll: (
    scroll: MouseScroll,
  ) => Effect.Effect<void, WebSocketError>;
  /**
   * Which backend presses keys and moves the pointer, or why none can. On
   * GNOME and KDE the first check asks the person to allow remote control.
   */
  readonly getInputStatus: Effect.Effect<InputStatus, WebSocketError>;
  readonly audioControl: (
    control: AudioControl,
  ) => Effect.Effect<void, WebSocketError>;
  /** Connects a paired device, waiting until it's connected. Linux only. */
  readonly bluetoothConnect: (
    device: BluetoothDeviceRequest,
  ) => Effect.Effect<void, WebSocketError>;
  /** Disconnects a paired device. Linux only. */
  readonly bluetoothDisconnect: (
    device: BluetoothDeviceRequest,
  ) => Effect.Effect<void, WebSocketError>;
  /** Forgets (unpairs) a device. Linux and Windows. */
  readonly bluetoothForget: (
    device: BluetoothDeviceRequest,
  ) => Effect.Effect<void, WebSocketError>;
  /** Turns the Bluetooth adapter on or off. Linux only. */
  readonly bluetoothSetPower: (
    power: BluetoothPowerRequest,
  ) => Effect.Effect<void, WebSocketError>;
  /** Sets one of a camera's controls. Linux only. */
  readonly cameraControl: (
    control: CameraControlRequest,
  ) => Effect.Effect<void, WebSocketError>;
  /**
   * Takes a picture with a camera, when the cameras.capture setting is on.
   * Linux only.
   */
  readonly cameraCapture: (
    request: CameraCaptureRequest,
  ) => Effect.Effect<CameraPicture, WebSocketError>;
  /** The text on the clipboard. */
  readonly getClipboard: Effect.Effect<ClipboardText, WebSocketError>;
  /** Puts text on the clipboard. Linux only. */
  readonly setClipboard: (
    request: ClipboardTextRequest,
  ) => Effect.Effect<void, WebSocketError>;
  /** Switches the power profile. Linux with power-profiles-daemon only. */
  readonly setPowerProfile: (
    request: PowerProfileRequest,
  ) => Effect.Effect<void, WebSocketError>;
  /** Keeps the system from idling, or lets it idle again. Linux only. */
  readonly setKeepAwake: (
    request: KeepAwakeRequest,
  ) => Effect.Effect<void, WebSocketError>;
  /** Asks a window to close, as its close button would. */
  readonly desktopCloseWindow: (
    window: DesktopWindowRequest,
  ) => Effect.Effect<void, WebSocketError>;
  /** Focuses a window, showing its workspace. */
  readonly desktopFocusWindow: (
    window: DesktopWindowRequest,
  ) => Effect.Effect<void, WebSocketError>;
  /** Shows and focuses a workspace. Not on Windows. */
  readonly desktopFocusWorkspace: (
    workspace: DesktopWorkspaceRequest,
  ) => Effect.Effect<void, WebSocketError>;
  /** Switches the keyboard layout. Hyprland and Windows only. */
  readonly desktopSetKeyboardLayout: (
    layout: DesktopKeyboardLayoutRequest,
  ) => Effect.Effect<void, WebSocketError>;
  readonly desktopSetWindowState: (
    state: DesktopWindowStateRequest,
  ) => Effect.Effect<void, WebSocketError>;
  readonly discordControl: (
    control: DiscordControl,
  ) => Effect.Effect<void, WebSocketError>;
  /** How far Discord is set up. */
  readonly getDiscordSetup: Effect.Effect<DiscordSetup, WebSocketError>;
  /** Saves the Discord application to authorize as, then connects. */
  readonly updateDiscordSetup: (credentials: {
    readonly clientId: string;
    readonly clientSecret: Redacted.Redacted;
  }) => Effect.Effect<DiscordSetup, WebSocketError>;
  readonly displayControl: (
    control: DisplayControl,
  ) => Effect.Effect<void, WebSocketError>;
  /** Runs a dispatcher on the focused window, as its bind would. */
  readonly hyprlandDispatch: (
    dispatch: HyprlandDispatchRequest,
  ) => Effect.Effect<void, WebSocketError>;
  /** Kills a window's app, without asking it to close first. */
  readonly hyprlandKillWindow: (
    window: DesktopWindowRequest,
  ) => Effect.Effect<void, WebSocketError>;
  readonly hyprlandMoveWindow: (
    move: HyprlandMoveWindowRequest,
  ) => Effect.Effect<void, WebSocketError>;
  readonly hyprlandReloadConfig: Effect.Effect<void, WebSocketError>;
  /** Triggers a global shortcut an app registered, as a bind to it would. */
  readonly hyprlandRunGlobalShortcut: (
    shortcut: HyprlandGlobalShortcutRequest,
  ) => Effect.Effect<void, WebSocketError>;
  readonly hyprlandSetWindow: (
    settings: HyprlandSetWindowRequest,
  ) => Effect.Effect<void, WebSocketError>;
  readonly hyprlandMoveWorkspace: (
    move: HyprlandMoveWorkspaceRequest,
  ) => Effect.Effect<void, WebSocketError>;
  readonly hyprlandRenameWorkspace: (
    rename: HyprlandRenameWorkspaceRequest,
  ) => Effect.Effect<void, WebSocketError>;
  /** Sets any config option until the config reloads. */
  readonly hyprlandSetOption: (
    option: HyprlandOptionRequest,
  ) => Effect.Effect<void, WebSocketError>;
  /** Reads any config option, such as `general.col.active_border`. */
  readonly hyprlandGetOption: (
    option: HyprlandOptionNameRequest,
  ) => Effect.Effect<HyprlandOptionValue, WebSocketError>;
  /** Where the pointer is, in pixels across every display. */
  readonly hyprlandGetCursorPosition: Effect.Effect<
    HyprlandCursorPosition,
    WebSocketError
  >;
  /** Moves the pointer, in pixels across every display. */
  readonly hyprlandMoveCursor: (
    position: HyprlandMoveCursorRequest,
  ) => Effect.Effect<void, WebSocketError>;
  /** The end of Hyprland's log, oldest line first. */
  readonly hyprlandGetLog: Effect.Effect<HyprlandLog, WebSocketError>;
  /** Sends a custom event, as a bind to the event dispatcher would. */
  readonly hyprlandSendEvent: (
    event: HyprlandSendEventRequest,
  ) => Effect.Effect<void, WebSocketError>;
  /** Runs a command through Hyprland. Needs `desktop.hyprlandCode`. */
  readonly hyprlandExec: (
    exec: HyprlandExecRequest,
  ) => Effect.Effect<void, WebSocketError>;
  /** Runs any dispatch in the config's language. Needs `desktop.hyprlandCode`. */
  readonly hyprlandDispatchRaw: (
    dispatch: HyprlandDispatchRawRequest,
  ) => Effect.Effect<void, WebSocketError>;
  /** Runs a line of Lua in Hyprland. Needs `desktop.hyprlandCode`. */
  readonly hyprlandEval: (
    code: HyprlandEvalRequest,
  ) => Effect.Effect<void, WebSocketError>;
  /** Switches binds to a submap, or back to the default. */
  readonly hyprlandSetSubmap: (
    submap: HyprlandSubmapRequest,
  ) => Effect.Effect<void, WebSocketError>;
  /** Controls media: an action for the player the module reports, or a full request. */
  readonly mediaControl: (
    control: MediaAction | MediaControl,
  ) => Effect.Effect<void, WebSocketError>;
  /** Sends a notification, returning its id for `dismissNotification` and `notificationEvents`. */
  readonly sendNotification: (
    notification: Notification,
  ) => Effect.Effect<number, WebSocketError>;
  /** Closes a notification System Bridge sent. Linux only. */
  readonly dismissNotification: (
    request: NotificationDismissRequest,
  ) => Effect.Effect<void, WebSocketError>;
  /** Presses a button on a notification System Bridge sent, as if pressed on the computer, and closes it. Linux only. */
  readonly pressNotification: (
    request: NotificationPressRequest,
  ) => Effect.Effect<void, WebSocketError>;
  /** The notifications System Bridge sends, and clicks on and closes of them, from any client. Clicks are Linux and Windows only, and closes Linux only. */
  readonly notificationEvents: Stream.Stream<NotificationEvent>;
  /** Opens, closes or toggles the Omarchy menu at a route. */
  readonly omarchyMenu: (
    menu: OmarchyMenuRequest,
  ) => Effect.Effect<void, WebSocketError>;
  /** Opens, closes or toggles an Omarchy shell panel. */
  readonly omarchyPanel: (
    panel: OmarchyPanelRequest,
  ) => Effect.Effect<void, WebSocketError>;
  readonly open: (target: OpenTarget) => Effect.Effect<void, WebSocketError>;
  readonly power: (action: PowerAction) => Effect.Effect<void, WebSocketError>;
  /** Ends a process, by its id from the processes module. */
  readonly killProcess: (
    process: ProcessKillRequest,
  ) => Effect.Effect<void, WebSocketError>;
  /** Asks the backend to exit. Does not wait for a reply. */
  readonly exitBackend: Effect.Effect<void, WebSocketError>;
}

interface PendingRequest {
  readonly event: EventType;
  readonly expected: ResponseType;
  readonly deferred: Deferred.Deferred<WebSocketResponse, WebSocketError>;
}

const decodeResponse = Schema.decodeEffect(
  Schema.fromJsonString(WebSocketResponse),
);

const decodeUpdate = Schema.decodeUnknownEffect(ModuleDataUpdate);

const powerEvents = {
  hibernate: ["POWER_HIBERNATE", "POWER_HIBERNATING"],
  lock: ["POWER_LOCK", "POWER_LOCKING"],
  logout: ["POWER_LOGOUT", "POWER_LOGGINGOUT"],
  restart: ["POWER_RESTART", "POWER_RESTARTING"],
  shutdown: ["POWER_SHUTDOWN", "POWER_SHUTTINGDOWN"],
  sleep: ["POWER_SLEEP", "POWER_SLEEPING"],
} as const satisfies Record<PowerAction, readonly [EventType, ResponseType]>;

const errorFromResponse = (
  response: WebSocketResponse,
  event: EventType,
  timeoutMs: number,
): Option.Option<WebSocketError> => {
  const message = response.message ?? `${event} failed`;

  return Match.value(response.subtype ?? "NONE").pipe(
    Match.when("LISTENER_ALREADY_REGISTERED", () => Option.none()),
    // Older System Bridge versions answer BAD_TOKEN
    Match.whenOr("BAD_TOKEN", "BAD_KEY", "BAD_API_KEY", () =>
      Option.some(new AuthenticationError({ message })),
    ),
    Match.when("TIMEOUT", () =>
      Option.some(new RequestTimeoutError({ event, timeoutMs })),
    ),
    Match.orElse((subtype) =>
      Option.some(new BadRequestError({ message, subtype })),
    ),
  );
};

const toConnectionError = (cause: Socket.SocketError) =>
  new ConnectionError({ message: cause.message, cause });

const encodeRequest = <A, I>(
  payload: Schema.Codec<A, I>,
  message: {
    readonly id: string;
    readonly event: EventType;
    readonly data: A;
  },
) =>
  Schema.encodeEffect(
    Schema.fromJsonString(
      Schema.Struct({
        id: Schema.String,
        event: Schema.String,
        data: payload,
      }),
    ),
  )(message).pipe(
    Effect.mapError(
      (cause) =>
        new DecodeError({
          message: `Invalid ${message.event} request: ${cause.message}`,
          cause,
        }),
    ),
  );

const decodeReply = <A>(
  schema: Schema.Decoder<A>,
  event: EventType,
  response: WebSocketResponse,
) =>
  Schema.decodeEffect(schema)(response.data ?? null).pipe(
    Effect.mapError(
      (cause) =>
        new DecodeError({
          message: `Invalid ${event} reply: ${cause.message}`,
          cause,
        }),
    ),
  );

const ignoreReply = Schema.Unknown;

const listOrEmpty = <A>(item: Schema.Decoder<A>) =>
  Schema.NullOr(Schema.Array(item));

export const make = Effect.fnUntraced(function* (options: WebSocketOptions) {
  const requestTimeout = Duration.fromInputUnsafe(
    options.requestTimeout ?? "8 seconds",
  );

  const dataTimeout = Duration.fromInputUnsafe(
    options.dataTimeout ?? "10 seconds",
  );

  // The backend allows 30 seconds for a Bluetooth device to connect
  const bluetoothTimeout = Duration.max(requestTimeout, Duration.seconds(35));

  // The backend allows 20 seconds for a camera to start and settle
  const cameraCaptureTimeout = Duration.max(
    requestTimeout,
    Duration.seconds(25),
  );

  // The backend allows 2 minutes for the person to allow remote control
  const inputStatusTimeout = Duration.max(
    requestTimeout,
    Duration.seconds(125),
  );

  // The backend allows 5 minutes for a service action, as for a command
  const serviceActionTimeout = Duration.max(
    requestTimeout,
    Duration.seconds(315),
  );

  const socket = yield* Socket.makeWebSocket(websocketUrl(options), {
    openTimeout: options.openTimeout ?? "10 seconds",
  });

  const pull = yield* Socket.readerString(socket).pipe(
    Effect.mapError(toConnectionError),
  );

  const writer = yield* socket.writer;

  // The key signs the connection in once, as the first message
  yield* writer
    .write(JSON.stringify({ type: "auth", key: Redacted.value(options.token) }))
    .pipe(Effect.mapError(toConnectionError));

  const pending = MutableHashMap.empty<string, PendingRequest>();

  const responses = yield* Effect.acquireRelease(
    PubSub.unbounded<WebSocketResponse>(),
    PubSub.shutdown,
  );

  // Settings the backend sends every client when any of them changes them
  const settingsResponses = yield* Effect.acquireRelease(
    PubSub.sliding<WebSocketResponse>(1),
    PubSub.shutdown,
  );

  const hyprlandEventResponses = yield* Effect.acquireRelease(
    PubSub.unbounded<WebSocketResponse>(),
    PubSub.shutdown,
  );

  const notificationEventResponses = yield* Effect.acquireRelease(
    PubSub.unbounded<WebSocketResponse>(),
    PubSub.shutdown,
  );

  const powerStateResponses = yield* Effect.acquireRelease(
    PubSub.unbounded<WebSocketResponse>(),
    PubSub.shutdown,
  );

  // Every client hears how a service action went
  const serviceActionResponses = yield* Effect.acquireRelease(
    PubSub.unbounded<WebSocketResponse>(),
    PubSub.shutdown,
  );

  const closed = yield* Deferred.make<never, ConnectionError>();

  // The backend answers a wrong key with BAD_KEY, then closes the socket
  const signInFailed = yield* Deferred.make<never, AuthenticationError>();

  const prefix = (yield* Random.nextInt).toString(36);

  const counter = yield* Ref.make(0);

  const settle = (
    response: WebSocketResponse,
    request: PendingRequest,
  ): Effect.Effect<boolean> => {
    if (response.type !== "ERROR") {
      return response.type === request.expected
        ? Deferred.succeed(request.deferred, response)
        : Effect.succeed(false);
    }

    return Option.match(
      errorFromResponse(
        response,
        request.event,
        Duration.toMillis(requestTimeout),
      ),
      {
        onNone: () => Deferred.succeed(request.deferred, response),
        onSome: (error) => Deferred.fail(request.deferred, error),
      },
    );
  };

  const onResponse = Effect.fnUntraced(function* (response: WebSocketResponse) {
    if (response.type === "ERROR" && response.subtype === "BAD_KEY") {
      const error = new AuthenticationError({
        message: response.message ?? "Invalid key",
      });

      yield* Deferred.fail(signInFailed, error);

      yield* Effect.forEach(
        MutableHashMap.values(pending),
        (request) => Deferred.fail(request.deferred, error),
        { discard: true },
      );

      return;
    }

    if (response.type === "DATA_UPDATE") {
      yield* PubSub.publish(responses, response);

      return;
    }

    if (response.type === "SETTINGS_CHANGED") {
      yield* PubSub.publish(settingsResponses, response);

      return;
    }

    if (response.type === "HYPRLAND_EVENT") {
      yield* PubSub.publish(hyprlandEventResponses, response);

      return;
    }

    if (
      response.type === "NOTIFICATION_ACTION" ||
      response.type === "NOTIFICATION_CLOSED" ||
      // The sender's own reply has its request's id
      (response.type === "NOTIFICATION_SENT" && response.id === "system")
    ) {
      yield* PubSub.publish(notificationEventResponses, response);

      return;
    }

    if (response.type === "POWER_STATE_CHANGED") {
      yield* PubSub.publish(powerStateResponses, response);

      return;
    }

    // Also the sender's answer, under its request's id, so it settles below
    if (response.type === "SERVICE_ACTION_COMPLETED") {
      yield* PubSub.publish(serviceActionResponses, response);
    }

    const request = Option.flatMap(Option.fromUndefinedOr(response.id), (id) =>
      MutableHashMap.get(pending, id),
    );

    if (Option.isSome(request)) {
      yield* settle(response, request.value);
    }
  });

  const readFrame = (frame: string) =>
    decodeResponse(frame).pipe(
      Effect.flatMap(onResponse),
      Effect.catch((error) =>
        Effect.logWarning(
          "Ignoring an unreadable System Bridge message",
          error.message,
        ),
      ),
    );

  const failPending = Effect.gen(function* () {
    const error = new ConnectionError({
      message: "The System Bridge connection closed",
    });

    yield* Deferred.fail(closed, error);

    yield* Effect.forEach(
      MutableHashMap.values(pending),
      (request) => Deferred.fail(request.deferred, error),
      { discard: true },
    );

    MutableHashMap.clear(pending);
  });

  yield* pull.pipe(
    Effect.mapError(toConnectionError),
    Effect.flatMap((frames) =>
      Effect.forEach(frames, readFrame, { discard: true }),
    ),
    Effect.forever,
    Effect.catch((error) => Deferred.fail(closed, error)),
    Effect.ensuring(failPending),
    Effect.forkScoped,
  );

  const nextId = Ref.getAndUpdate(counter, (n) => n + 1).pipe(
    Effect.map((n) => `${prefix}-${n}`),
  );

  const write = <A, I>(
    event: EventType,
    id: string,
    payload: Schema.Codec<A, I>,
    data: A,
  ) =>
    encodeRequest(payload, {
      id,
      event,
      data,
    }).pipe(
      Effect.flatMap((frame) =>
        writer.write(frame).pipe(Effect.mapError(toConnectionError)),
      ),
    );

  /**
   * Sends an event, waits for the reply of the expected type and decodes it.
   * `timeout` overrides the request timeout for an event the backend takes
   * longer to answer.
   */
  const call = Effect.fnUntraced(function* <A, I, B>(
    event: EventType,
    expected: ResponseType,
    payload: Schema.Codec<A, I>,
    data: A,
    reply: Schema.Decoder<B>,
    timeout: Duration.Duration = requestTimeout,
  ) {
    const id = yield* nextId;

    const deferred = yield* Deferred.make<WebSocketResponse, WebSocketError>();

    MutableHashMap.set(pending, id, { event, expected, deferred });

    const response = yield* write(event, id, payload, data).pipe(
      Effect.andThen(
        Effect.raceAllFirst([
          Deferred.await(deferred),
          // Before closed: a rejected key closes the socket too
          Deferred.await(signInFailed),
          Deferred.await(closed),
        ]),
      ),
      Effect.timeoutOrElse({
        duration: timeout,
        orElse: () =>
          Effect.fail(
            new RequestTimeoutError({
              event,
              timeoutMs: Duration.toMillis(timeout),
            }),
          ),
      }),
      Effect.ensuring(
        Effect.sync(() => {
          MutableHashMap.remove(pending, id);
        }),
      ),
    );

    return yield* decodeReply(reply, event, response);
  });

  const updates: Stream.Stream<ModuleDataUpdate> = Stream.fromPubSub(
    responses,
  ).pipe(
    Stream.filter((response) => Predicate.isNotNullish(response.data)),
    Stream.filterMapEffect((response) =>
      decodeUpdate({ module: response.module, data: response.data }).pipe(
        Effect.map(Result.succeed),
        Effect.catch((error) =>
          Effect.logWarning(
            `Skipping an unreadable ${response.module ?? "module"} update`,
            error.message,
          ).pipe(Effect.as(Result.fail(response))),
        ),
      ),
    ),
  );

  const settingsChanges: Stream.Stream<Settings> = Stream.fromPubSub(
    settingsResponses,
  ).pipe(
    Stream.filterMapEffect((response) =>
      Schema.decodeUnknownEffect(Settings)(response.data).pipe(
        Effect.map(Result.succeed),
        Effect.catch((error) =>
          Effect.logWarning(
            "Skipping unreadable changed settings",
            error.message,
          ).pipe(Effect.as(Result.fail(response))),
        ),
      ),
    ),
  );

  const hyprlandEvents: Stream.Stream<HyprlandEvent> = Stream.fromPubSub(
    hyprlandEventResponses,
  ).pipe(
    Stream.filterMapEffect((response) =>
      Schema.decodeUnknownEffect(HyprlandEvent)(response.data).pipe(
        Effect.map(Result.succeed),
        Effect.catch((error) =>
          Effect.logWarning(
            "Skipping an unreadable Hyprland event",
            error.message,
          ).pipe(Effect.as(Result.fail(response))),
        ),
      ),
    ),
  );

  const notificationEvents: Stream.Stream<NotificationEvent> =
    Stream.fromPubSub(notificationEventResponses).pipe(
      Stream.filterMapEffect((response) =>
        Schema.decodeUnknownEffect(NotificationEvent)(response.data).pipe(
          Effect.map(Result.succeed),
          Effect.catch((error) =>
            Effect.logWarning(
              "Skipping an unreadable notification event",
              error.message,
            ).pipe(Effect.as(Result.fail(response))),
          ),
        ),
      ),
    );

  const serviceActionResults: Stream.Stream<ServiceActionResult> =
    Stream.fromPubSub(serviceActionResponses).pipe(
      Stream.filterMapEffect((response) =>
        Schema.decodeUnknownEffect(ServiceActionResult)(response.data).pipe(
          Effect.map(Result.succeed),
          Effect.catch((error) =>
            Effect.logWarning(
              "Skipping an unreadable service action result",
              error.message,
            ).pipe(Effect.as(Result.fail(response))),
          ),
        ),
      ),
    );

  const powerStateChanges: Stream.Stream<PowerStateEvent> = Stream.fromPubSub(
    powerStateResponses,
  ).pipe(
    Stream.filterMapEffect((response) =>
      Schema.decodeUnknownEffect(PowerStateEvent)(response.data).pipe(
        Effect.map(Result.succeed),
        Effect.catch((error) =>
          Effect.logWarning(
            "Skipping an unreadable power state change",
            error.message,
          ).pipe(Effect.as(Result.fail(response))),
        ),
      ),
    ),
  );

  const collectModules = Effect.fnUntraced(function* (
    subscription: PubSub.Subscription<WebSocketResponse>,
    modules: ReadonlyArray<ModuleName>,
  ) {
    const wanted = new Set<string>(modules);

    // The backend replies for every module asked for, with null data when it
    // has none, so a module has answered once any reply for it arrives
    const answered = new Set<string>();

    const received = new Map<string, WebSocketResponse["data"]>();

    const missingError = (missing: ReadonlyArray<ModuleName>) =>
      new DataMissingError({
        modules: missing,
        message: `No data received for ${missing.join(", ")}`,
      });

    yield* PubSub.take(subscription).pipe(
      Effect.tap((response) =>
        Effect.sync(() => {
          if (
            Predicate.isNotUndefined(response.module) &&
            wanted.has(response.module)
          ) {
            answered.add(response.module);

            if (Predicate.isNotNullish(response.data)) {
              received.set(response.module, response.data);
            }
          }
        }),
      ),
      Effect.repeat({ until: () => answered.size === wanted.size }),
      // Only a backend that never answers waits this long
      Effect.timeoutOrElse({
        duration: dataTimeout,
        orElse: () =>
          Effect.fail(
            missingError(modules.filter((module) => !received.has(module))),
          ),
      }),
    );

    const missing = modules.filter((module) => !received.has(module));

    if (missing.length > 0) {
      return yield* missingError(missing);
    }

    return yield* Schema.decodeEffect(ModulesData)(
      Object.fromEntries(received),
    ).pipe(
      Effect.mapError(
        (cause) =>
          new DecodeError({
            message: `Invalid module data: ${cause.message}`,
            cause,
          }),
      ),
    );
  });

  const getData = Effect.fn("SystemBridgeWebSocket.getData")(function* (
    modules: ReadonlyArray<ModuleName>,
  ) {
    const subscription = yield* PubSub.subscribe(responses);

    yield* call(
      "GET_DATA",
      "DATA_GET",
      ModulesRequest,
      { modules },
      ignoreReply,
    );

    // The module data comes after the reply, so a socket that closes in
    // between fails the call at once rather than after dataTimeout
    return yield* Effect.raceAllFirst([
      collectModules(subscription, modules),
      Deferred.await(signInFailed),
      Deferred.await(closed),
    ]);
  }, Effect.scoped);

  const registerDataListener = Effect.fn(
    "SystemBridgeWebSocket.registerDataListener",
  )(function* (modules: ReadonlyArray<ModuleName>) {
    yield* call(
      "REGISTER_DATA_LISTENER",
      "DATA_LISTENER_REGISTERED",
      ModulesRequest,
      { modules },
      ignoreReply,
    );
  });

  const unregisterDataListener = call(
    "UNREGISTER_DATA_LISTENER",
    "DATA_LISTENER_UNREGISTERED",
    Empty,
    {},
    ignoreReply,
  ).pipe(
    Effect.asVoid,
    Effect.withSpan("SystemBridgeWebSocket.unregisterDataListener"),
  );

  const getHistory = Effect.fn("SystemBridgeWebSocket.getHistory")(function* (
    request: HistoryRequest = {},
  ) {
    return yield* call(
      "GET_HISTORY",
      "HISTORY",
      HistoryRequest,
      request,
      MetricHistory,
    );
  });

  const getDiagnostics = call(
    "GET_DIAGNOSTICS",
    "DIAGNOSTICS",
    Empty,
    {},
    Diagnostics,
  ).pipe(Effect.withSpan("SystemBridgeWebSocket.getDiagnostics"));

  const getDirectories = call(
    "GET_DIRECTORIES",
    "DIRECTORIES",
    Empty,
    {},
    listOrEmpty(MediaDirectory),
  ).pipe(
    Effect.map((directories) => directories ?? []),
    Effect.withSpan("SystemBridgeWebSocket.getDirectories"),
  );

  const getDirectory = Effect.fn("SystemBridgeWebSocket.getDirectory")(
    function* (base: string) {
      return yield* call(
        "GET_DIRECTORY",
        "DIRECTORY",
        DirectoryRequest,
        { base },
        Directory,
      );
    },
  );

  const getFiles = Effect.fn("SystemBridgeWebSocket.getFiles")(function* (
    request: GetFilesRequest,
  ) {
    const files = yield* call(
      "GET_FILES",
      "FILES",
      GetFilesRequest,
      request,
      listOrEmpty(FileInfo),
    );

    return files ?? [];
  });

  const getFile = Effect.fn("SystemBridgeWebSocket.getFile")(function* (
    path: string,
  ) {
    return yield* call("GET_FILE", "FILE", PathRequest, { path }, FileDetails);
  });

  const getDiskMounts = call(
    "GET_DISK_MOUNTS",
    "DISK_MOUNTS",
    Empty,
    {},
    DiskMountsResponse,
  ).pipe(Effect.withSpan("SystemBridgeWebSocket.getDiskMounts"));

  const getSettings = call(
    "GET_SETTINGS",
    "SETTINGS_RESULT",
    Empty,
    {},
    Settings,
  ).pipe(Effect.withSpan("SystemBridgeWebSocket.getSettings"));

  const changeCommand = (
    event: "COMMAND_ADD" | "COMMAND_UPDATE",
    expected: "COMMAND_ADDED" | "COMMAND_UPDATED",
  ) =>
    Effect.fn(`SystemBridgeWebSocket.${event}`)(function* (
      command: SettingsCommandDefinition,
    ) {
      return yield* call(
        event,
        expected,
        SettingsCommandDefinition,
        command,
        Settings,
      );
    });

  const addCommand = changeCommand("COMMAND_ADD", "COMMAND_ADDED");

  const updateCommand = changeCommand("COMMAND_UPDATE", "COMMAND_UPDATED");

  const removeCommand = Effect.fn("SystemBridgeWebSocket.removeCommand")(
    function* (id: string) {
      return yield* call(
        "COMMAND_REMOVE",
        "COMMAND_REMOVED",
        CommandIdRequest,
        { id },
        Settings,
      );
    },
  );

  const getCommandPrefabs = call(
    "GET_COMMAND_PREFABS",
    "COMMAND_PREFABS",
    Empty,
    {},
    Schema.Array(CommandPrefab),
  ).pipe(Effect.withSpan("SystemBridgeWebSocket.getCommandPrefabs"));

  const updateSettings = Effect.fn("SystemBridgeWebSocket.updateSettings")(
    function* (settings: Settings) {
      return yield* call(
        "UPDATE_SETTINGS",
        "SETTINGS_UPDATED",
        Settings,
        settings,
        Settings,
      );
    },
  );

  const validateDirectory = Effect.fn(
    "SystemBridgeWebSocket.validateDirectory",
  )(function* (path: string) {
    const result = yield* call(
      "VALIDATE_DIRECTORY",
      "DIRECTORY_VALIDATED",
      PathRequest,
      { path },
      ValidateDirectoryResult,
    );

    return result.valid;
  });

  const executeCommand = Effect.fn("SystemBridgeWebSocket.executeCommand")(
    function* (commandID: string) {
      return yield* call(
        "COMMAND_EXECUTE",
        "COMMAND_COMPLETED",
        CommandRequest,
        { commandID },
        CommandResult,
      );
    },
  );

  const serviceAction = Effect.fn("SystemBridgeWebSocket.serviceAction")(
    function* (request: ServiceActionRequest) {
      return yield* call(
        "SERVICE_ACTION",
        "SERVICE_ACTION_COMPLETED",
        ServiceActionRequest,
        request,
        ServiceActionResult,
        serviceActionTimeout,
      );
    },
  );

  const keyboardKeypress = Effect.fn("SystemBridgeWebSocket.keyboardKeypress")(
    function* (keypress: KeyboardKeypress) {
      yield* call(
        "KEYBOARD_KEYPRESS",
        "KEYBOARD_KEY_PRESSED",
        KeyboardKeypress,
        keypress,
        ignoreReply,
      );
    },
  );

  const keyboardText = Effect.fn("SystemBridgeWebSocket.keyboardText")(
    function* (text: KeyboardText) {
      yield* call(
        "KEYBOARD_TEXT",
        "KEYBOARD_TEXT_SENT",
        KeyboardText,
        text,
        ignoreReply,
      );
    },
  );

  const mouseMove = Effect.fn("SystemBridgeWebSocket.mouseMove")(function* (
    move: MouseMove,
  ) {
    yield* call("MOUSE_MOVE", "MOUSE_MOVED", MouseMove, move, ignoreReply);
  });

  const mouseClick = Effect.fn("SystemBridgeWebSocket.mouseClick")(function* (
    click: MouseClick,
  ) {
    yield* call("MOUSE_CLICK", "MOUSE_CLICKED", MouseClick, click, ignoreReply);
  });

  const mouseButton = Effect.fn("SystemBridgeWebSocket.mouseButton")(function* (
    button: MouseButton,
  ) {
    yield* call(
      "MOUSE_BUTTON",
      "MOUSE_BUTTON_SET",
      MouseButton,
      button,
      ignoreReply,
    );
  });

  const mouseScroll = Effect.fn("SystemBridgeWebSocket.mouseScroll")(function* (
    scroll: MouseScroll,
  ) {
    yield* call(
      "MOUSE_SCROLL",
      "MOUSE_SCROLLED",
      MouseScroll,
      scroll,
      ignoreReply,
    );
  });

  const getInputStatus = call(
    "GET_INPUT_STATUS",
    "INPUT_STATUS",
    Empty,
    {},
    InputStatus,
    inputStatusTimeout,
  ).pipe(Effect.withSpan("SystemBridgeWebSocket.getInputStatus"));

  const audioControl = Effect.fn("SystemBridgeWebSocket.audioControl")(
    function* (control: AudioControl) {
      yield* call(
        "AUDIO_CONTROL",
        "AUDIO_CONTROLLED",
        AudioControl,
        control,
        ignoreReply,
      );
    },
  );

  const bluetoothConnect = Effect.fn("SystemBridgeWebSocket.bluetoothConnect")(
    function* (device: BluetoothDeviceRequest) {
      yield* call(
        "BLUETOOTH_CONNECT",
        "BLUETOOTH_CONNECTED",
        BluetoothDeviceRequest,
        device,
        ignoreReply,
        bluetoothTimeout,
      );
    },
  );

  const bluetoothDisconnect = Effect.fn(
    "SystemBridgeWebSocket.bluetoothDisconnect",
  )(function* (device: BluetoothDeviceRequest) {
    yield* call(
      "BLUETOOTH_DISCONNECT",
      "BLUETOOTH_DISCONNECTED",
      BluetoothDeviceRequest,
      device,
      ignoreReply,
      bluetoothTimeout,
    );
  });

  const bluetoothForget = Effect.fn("SystemBridgeWebSocket.bluetoothForget")(
    function* (device: BluetoothDeviceRequest) {
      yield* call(
        "BLUETOOTH_FORGET",
        "BLUETOOTH_FORGOTTEN",
        BluetoothDeviceRequest,
        device,
        ignoreReply,
        bluetoothTimeout,
      );
    },
  );

  const bluetoothSetPower = Effect.fn(
    "SystemBridgeWebSocket.bluetoothSetPower",
  )(function* (power: BluetoothPowerRequest) {
    yield* call(
      "BLUETOOTH_SET_POWER",
      "BLUETOOTH_POWER_SET",
      BluetoothPowerRequest,
      power,
      ignoreReply,
      bluetoothTimeout,
    );
  });

  const cameraControl = Effect.fn("SystemBridgeWebSocket.cameraControl")(
    function* (control: CameraControlRequest) {
      yield* call(
        "CAMERA_CONTROL",
        "CAMERA_CONTROLLED",
        CameraControlRequest,
        control,
        ignoreReply,
      );
    },
  );

  const cameraCapture = Effect.fn("SystemBridgeWebSocket.cameraCapture")(
    function* (request: CameraCaptureRequest) {
      return yield* call(
        "CAMERA_CAPTURE",
        "CAMERA_CAPTURED",
        CameraCaptureRequest,
        request,
        CameraPicture,
        cameraCaptureTimeout,
      );
    },
  );

  const getClipboard = call(
    "CLIPBOARD_GET_TEXT",
    "CLIPBOARD_TEXT",
    Empty,
    {},
    ClipboardText,
  ).pipe(Effect.withSpan("SystemBridgeWebSocket.getClipboard"));

  const setClipboard = Effect.fn("SystemBridgeWebSocket.setClipboard")(
    function* (request: ClipboardTextRequest) {
      yield* call(
        "CLIPBOARD_SET_TEXT",
        "CLIPBOARD_TEXT_SET",
        ClipboardTextRequest,
        request,
        ignoreReply,
      );
    },
  );

  const setPowerProfile = Effect.fn("SystemBridgeWebSocket.setPowerProfile")(
    function* (request: PowerProfileRequest) {
      yield* call(
        "SYSTEM_SET_POWER_PROFILE",
        "SYSTEM_POWER_PROFILE_SET",
        PowerProfileRequest,
        request,
        ignoreReply,
      );
    },
  );

  const setKeepAwake = Effect.fn("SystemBridgeWebSocket.setKeepAwake")(
    function* (request: KeepAwakeRequest) {
      yield* call(
        "SYSTEM_SET_KEEP_AWAKE",
        "SYSTEM_KEEP_AWAKE_SET",
        KeepAwakeRequest,
        request,
        ignoreReply,
      );
    },
  );

  const discordControl = Effect.fn("SystemBridgeWebSocket.discordControl")(
    function* (control: DiscordControl) {
      yield* call(
        "DISCORD_CONTROL",
        "DISCORD_CONTROLLED",
        DiscordControl,
        control,
        ignoreReply,
      );
    },
  );

  const getDiscordSetup = call(
    "GET_DISCORD_SETUP",
    "DISCORD_SETUP",
    Empty,
    {},
    DiscordSetup,
  ).pipe(Effect.withSpan("SystemBridgeWebSocket.getDiscordSetup"));

  const updateDiscordSetup = Effect.fn(
    "SystemBridgeWebSocket.updateDiscordSetup",
  )(function* (credentials: {
    readonly clientId: string;
    readonly clientSecret: Redacted.Redacted;
  }) {
    return yield* call(
      "UPDATE_DISCORD_SETUP",
      "DISCORD_SETUP_UPDATED",
      DiscordSetupRequest,
      {
        clientId: credentials.clientId,
        clientSecret: Redacted.value(credentials.clientSecret),
      },
      DiscordSetup,
    );
  });

  const displayControl = Effect.fn("SystemBridgeWebSocket.displayControl")(
    function* (control: DisplayControl) {
      yield* call(
        "DISPLAY_CONTROL",
        "DISPLAY_CONTROLLED",
        DisplayControl,
        control,
        ignoreReply,
      );
    },
  );

  const desktopCloseWindow = Effect.fn(
    "SystemBridgeWebSocket.desktopCloseWindow",
  )(function* (window: DesktopWindowRequest) {
    yield* call(
      "DESKTOP_CLOSE_WINDOW",
      "DESKTOP_WINDOW_CLOSED",
      DesktopWindowRequest,
      window,
      ignoreReply,
    );
  });

  const desktopFocusWindow = Effect.fn(
    "SystemBridgeWebSocket.desktopFocusWindow",
  )(function* (window: DesktopWindowRequest) {
    yield* call(
      "DESKTOP_FOCUS_WINDOW",
      "DESKTOP_WINDOW_FOCUSED",
      DesktopWindowRequest,
      window,
      ignoreReply,
    );
  });

  const desktopFocusWorkspace = Effect.fn(
    "SystemBridgeWebSocket.desktopFocusWorkspace",
  )(function* (workspace: DesktopWorkspaceRequest) {
    yield* call(
      "DESKTOP_FOCUS_WORKSPACE",
      "DESKTOP_WORKSPACE_FOCUSED",
      DesktopWorkspaceRequest,
      workspace,
      ignoreReply,
    );
  });

  const desktopSetKeyboardLayout = Effect.fn(
    "SystemBridgeWebSocket.desktopSetKeyboardLayout",
  )(function* (layout: DesktopKeyboardLayoutRequest) {
    yield* call(
      "DESKTOP_SET_KEYBOARD_LAYOUT",
      "DESKTOP_KEYBOARD_LAYOUT_SET",
      DesktopKeyboardLayoutRequest,
      layout,
      ignoreReply,
    );
  });

  const desktopSetWindowState = Effect.fn(
    "SystemBridgeWebSocket.desktopSetWindowState",
  )(function* (state: DesktopWindowStateRequest) {
    yield* call(
      "DESKTOP_SET_WINDOW_STATE",
      "DESKTOP_WINDOW_STATE_SET",
      DesktopWindowStateRequest,
      state,
      ignoreReply,
    );
  });

  const hyprlandDispatch = Effect.fn("SystemBridgeWebSocket.hyprlandDispatch")(
    function* (dispatch: HyprlandDispatchRequest) {
      yield* call(
        "HYPRLAND_DISPATCH",
        "HYPRLAND_DISPATCHED",
        HyprlandDispatchRequest,
        dispatch,
        ignoreReply,
      );
    },
  );

  const hyprlandKillWindow = Effect.fn(
    "SystemBridgeWebSocket.hyprlandKillWindow",
  )(function* (window: DesktopWindowRequest) {
    yield* call(
      "HYPRLAND_KILL_WINDOW",
      "HYPRLAND_WINDOW_KILLED",
      DesktopWindowRequest,
      window,
      ignoreReply,
    );
  });

  const hyprlandMoveWindow = Effect.fn(
    "SystemBridgeWebSocket.hyprlandMoveWindow",
  )(function* (move: HyprlandMoveWindowRequest) {
    yield* call(
      "HYPRLAND_MOVE_WINDOW",
      "HYPRLAND_WINDOW_MOVED",
      HyprlandMoveWindowRequest,
      move,
      ignoreReply,
    );
  });

  const hyprlandReloadConfig = call(
    "HYPRLAND_RELOAD_CONFIG",
    "HYPRLAND_CONFIG_RELOADED",
    Empty,
    {},
    ignoreReply,
  ).pipe(
    Effect.asVoid,
    Effect.withSpan("SystemBridgeWebSocket.hyprlandReloadConfig"),
  );

  const hyprlandRunGlobalShortcut = Effect.fn(
    "SystemBridgeWebSocket.hyprlandRunGlobalShortcut",
  )(function* (shortcut: HyprlandGlobalShortcutRequest) {
    yield* call(
      "HYPRLAND_RUN_GLOBAL_SHORTCUT",
      "HYPRLAND_GLOBAL_SHORTCUT_RUN",
      HyprlandGlobalShortcutRequest,
      shortcut,
      ignoreReply,
    );
  });

  const hyprlandSetWindow = Effect.fn(
    "SystemBridgeWebSocket.hyprlandSetWindow",
  )(function* (settings: HyprlandSetWindowRequest) {
    yield* call(
      "HYPRLAND_SET_WINDOW",
      "HYPRLAND_WINDOW_SET",
      HyprlandSetWindowRequest,
      settings,
      ignoreReply,
    );
  });

  const hyprlandMoveWorkspace = Effect.fn(
    "SystemBridgeWebSocket.hyprlandMoveWorkspace",
  )(function* (move: HyprlandMoveWorkspaceRequest) {
    yield* call(
      "HYPRLAND_MOVE_WORKSPACE",
      "HYPRLAND_WORKSPACE_MOVED",
      HyprlandMoveWorkspaceRequest,
      move,
      ignoreReply,
    );
  });

  const hyprlandRenameWorkspace = Effect.fn(
    "SystemBridgeWebSocket.hyprlandRenameWorkspace",
  )(function* (rename: HyprlandRenameWorkspaceRequest) {
    yield* call(
      "HYPRLAND_RENAME_WORKSPACE",
      "HYPRLAND_WORKSPACE_RENAMED",
      HyprlandRenameWorkspaceRequest,
      rename,
      ignoreReply,
    );
  });

  const hyprlandSetOption = Effect.fn(
    "SystemBridgeWebSocket.hyprlandSetOption",
  )(function* (option: HyprlandOptionRequest) {
    yield* call(
      "HYPRLAND_SET_OPTION",
      "HYPRLAND_OPTION_SET",
      HyprlandOptionRequest,
      option,
      ignoreReply,
    );
  });

  const hyprlandGetOption = Effect.fn(
    "SystemBridgeWebSocket.hyprlandGetOption",
  )(function* (option: HyprlandOptionNameRequest) {
    return yield* call(
      "HYPRLAND_GET_OPTION",
      "HYPRLAND_OPTION",
      HyprlandOptionNameRequest,
      option,
      HyprlandOptionValue,
    );
  });

  const hyprlandGetCursorPosition = call(
    "HYPRLAND_GET_CURSOR_POSITION",
    "HYPRLAND_CURSOR_POSITION",
    Empty,
    {},
    HyprlandCursorPosition,
  ).pipe(Effect.withSpan("SystemBridgeWebSocket.hyprlandGetCursorPosition"));

  const hyprlandMoveCursor = Effect.fn(
    "SystemBridgeWebSocket.hyprlandMoveCursor",
  )(function* (position: HyprlandMoveCursorRequest) {
    yield* call(
      "HYPRLAND_MOVE_CURSOR",
      "HYPRLAND_CURSOR_MOVED",
      HyprlandMoveCursorRequest,
      position,
      ignoreReply,
    );
  });

  const hyprlandGetLog = call(
    "HYPRLAND_GET_LOG",
    "HYPRLAND_LOG",
    Empty,
    {},
    HyprlandLog,
  ).pipe(Effect.withSpan("SystemBridgeWebSocket.hyprlandGetLog"));

  const hyprlandSendEvent = Effect.fn(
    "SystemBridgeWebSocket.hyprlandSendEvent",
  )(function* (event: HyprlandSendEventRequest) {
    yield* call(
      "HYPRLAND_SEND_EVENT",
      "HYPRLAND_EVENT_SENT",
      HyprlandSendEventRequest,
      event,
      ignoreReply,
    );
  });

  const hyprlandExec = Effect.fn("SystemBridgeWebSocket.hyprlandExec")(
    function* (exec: HyprlandExecRequest) {
      yield* call(
        "HYPRLAND_EXEC",
        "HYPRLAND_EXECUTED",
        HyprlandExecRequest,
        exec,
        ignoreReply,
      );
    },
  );

  const hyprlandDispatchRaw = Effect.fn(
    "SystemBridgeWebSocket.hyprlandDispatchRaw",
  )(function* (dispatch: HyprlandDispatchRawRequest) {
    yield* call(
      "HYPRLAND_DISPATCH_RAW",
      "HYPRLAND_RAW_DISPATCHED",
      HyprlandDispatchRawRequest,
      dispatch,
      ignoreReply,
    );
  });

  const hyprlandEval = Effect.fn("SystemBridgeWebSocket.hyprlandEval")(
    function* (code: HyprlandEvalRequest) {
      yield* call(
        "HYPRLAND_EVAL",
        "HYPRLAND_EVALUATED",
        HyprlandEvalRequest,
        code,
        ignoreReply,
      );
    },
  );

  const hyprlandSetSubmap = Effect.fn(
    "SystemBridgeWebSocket.hyprlandSetSubmap",
  )(function* (submap: HyprlandSubmapRequest) {
    yield* call(
      "HYPRLAND_SET_SUBMAP",
      "HYPRLAND_SUBMAP_SET",
      HyprlandSubmapRequest,
      submap,
      ignoreReply,
    );
  });

  const mediaControl = Effect.fn("SystemBridgeWebSocket.mediaControl")(
    function* (control: MediaAction | MediaControl) {
      yield* call(
        "MEDIA_CONTROL",
        "MEDIA_CONTROLLED",
        MediaControl,
        isMediaAction(control) ? { action: control } : control,
        ignoreReply,
      );
    },
  );

  const sendNotification = Effect.fn("SystemBridgeWebSocket.sendNotification")(
    function* (notification: Notification) {
      const sent = yield* call(
        "NOTIFICATION",
        "NOTIFICATION_SENT",
        Notification,
        notification,
        NotificationSent,
      );

      return sent.id;
    },
  );

  const dismissNotification = Effect.fn(
    "SystemBridgeWebSocket.dismissNotification",
  )(function* (request: NotificationDismissRequest) {
    yield* call(
      "NOTIFICATION_DISMISS",
      "NOTIFICATION_DISMISSED",
      NotificationDismissRequest,
      request,
      ignoreReply,
    );
  });

  const pressNotification = Effect.fn(
    "SystemBridgeWebSocket.pressNotification",
  )(function* (request: NotificationPressRequest) {
    yield* call(
      "NOTIFICATION_PRESS",
      "NOTIFICATION_PRESSED",
      NotificationPressRequest,
      request,
      ignoreReply,
    );
  });

  const omarchyMenu = Effect.fn("SystemBridgeWebSocket.omarchyMenu")(function* (
    menu: OmarchyMenuRequest,
  ) {
    yield* call(
      "OMARCHY_MENU",
      "OMARCHY_MENU_CHANGED",
      OmarchyMenuRequest,
      menu,
      ignoreReply,
    );
  });

  const omarchyPanel = Effect.fn("SystemBridgeWebSocket.omarchyPanel")(
    function* (panel: OmarchyPanelRequest) {
      yield* call(
        "OMARCHY_PANEL",
        "OMARCHY_PANEL_CHANGED",
        OmarchyPanelRequest,
        panel,
        ignoreReply,
      );
    },
  );

  const open = Effect.fn("SystemBridgeWebSocket.open")(function* (
    target: OpenTarget,
  ) {
    yield* call("OPEN", "OPENED", OpenTarget, target, ignoreReply);
  });

  const killProcess = Effect.fn("SystemBridgeWebSocket.killProcess")(function* (
    process: ProcessKillRequest,
  ) {
    yield* call(
      "PROCESS_KILL",
      "PROCESS_KILLED",
      ProcessKillRequest,
      process,
      ignoreReply,
    );
  });

  const power = Effect.fn("SystemBridgeWebSocket.power")(function* (
    action: PowerAction,
  ) {
    const [event, expected] = powerEvents[action];

    yield* call(event, expected, Empty, {}, ignoreReply);
  });

  const exitBackend = nextId.pipe(
    Effect.flatMap((id) => write("EXIT_APPLICATION", id, Empty, {})),
    Effect.withSpan("SystemBridgeWebSocket.exitBackend"),
  );

  return SystemBridgeWebSocket.of({
    updates,
    closed: Deferred.await(closed),
    getData,
    registerDataListener,
    unregisterDataListener,
    getHistory,
    getDiagnostics,
    getDirectories,
    getDirectory,
    getFiles,
    getFile,
    getDiskMounts,
    getSettings,
    updateSettings,
    validateDirectory,
    settingsChanges,
    hyprlandEvents,
    powerStateChanges,
    notificationEvents,
    addCommand,
    updateCommand,
    removeCommand,
    getCommandPrefabs,
    executeCommand,
    serviceAction,
    serviceActionResults,
    keyboardKeypress,
    keyboardText,
    mouseMove,
    mouseClick,
    mouseButton,
    mouseScroll,
    getInputStatus,
    audioControl,
    bluetoothConnect,
    bluetoothDisconnect,
    bluetoothForget,
    bluetoothSetPower,
    cameraControl,
    cameraCapture,
    getClipboard,
    setClipboard,
    setPowerProfile,
    setKeepAwake,
    desktopCloseWindow,
    desktopFocusWindow,
    desktopFocusWorkspace,
    desktopSetKeyboardLayout,
    desktopSetWindowState,
    discordControl,
    getDiscordSetup,
    updateDiscordSetup,
    displayControl,
    hyprlandDispatch,
    hyprlandKillWindow,
    hyprlandMoveWindow,
    hyprlandReloadConfig,
    hyprlandRunGlobalShortcut,
    hyprlandSetWindow,
    hyprlandMoveWorkspace,
    hyprlandRenameWorkspace,
    hyprlandSetOption,
    hyprlandGetOption,
    hyprlandGetCursorPosition,
    hyprlandMoveCursor,
    hyprlandGetLog,
    hyprlandSendEvent,
    hyprlandExec,
    hyprlandDispatchRaw,
    hyprlandEval,
    hyprlandSetSubmap,
    mediaControl,
    sendNotification,
    dismissNotification,
    pressNotification,
    omarchyMenu,
    omarchyPanel,
    open,
    power,
    killProcess,
    exitBackend,
  });
});

export class SystemBridgeWebSocket extends Context.Service<
  SystemBridgeWebSocket,
  Interface
>()("@timmo001/effect-system-bridge/SystemBridgeWebSocket") {
  /** Needs a `WebSocketConstructor`. The socket closes with the layer. */
  static readonly layer = (options: WebSocketOptions) =>
    Layer.effect(SystemBridgeWebSocket, make(options));

  /** Uses the global `WebSocket`. */
  static readonly layerGlobal = (options: WebSocketOptions) =>
    SystemBridgeWebSocket.layer(options).pipe(
      Layer.provide(Socket.layerWebSocketConstructorGlobal),
    );
}
