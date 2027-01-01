/**
 * The changes the demo lets happen, held in the page's memory. Each one reads
 * its request with the connector's own schema and answers `undefined` for
 * anything it doesn't do, which refuses it.
 */
import {
  AudioControl,
  BluetoothDeviceRequest,
  BluetoothPowerRequest,
  DisplayControl,
  KeepAwakeRequest,
  MediaControl,
  PowerProfileRequest,
  Settings,
  type ResponseType,
} from "@timmo001/effect-system-bridge";
import { Equal, Option, Schema } from "effect";

import type { DemoData, Modules } from "./data";
import { isPlaying } from "./live";

/** What a change can read: the made-up computer as it is when asked. */
export interface State {
  /** The values the figures are worked out from, which changes replace. */
  readonly base: Modules;
  /** The modules the page is being shown. */
  readonly shown: Modules;
  /** What it all was when the page opened. */
  readonly start: DemoData["modules"];
  readonly settings: DemoData["settings"];
  /** Now, in milliseconds. */
  readonly time: number;
  /** Seconds since the page opened. */
  readonly elapsed: number;
  /** Each muted player's volume from before, so muting again puts it back. */
  readonly muted: Map<string, number>;
}

export interface Change {
  readonly type: ResponseType;
  readonly data: DemoData["settings"] | null;
  readonly modules: Partial<Modules>;
  readonly settings?: DemoData["settings"];
}

/** A request's `data`, as it came off the wire. */
export type Payload = Schema.Json | undefined;

type Run = (state: State, payload: Payload) => Change | undefined;

const held = <A>(
  schema: Schema.ConstraintDecoder<A>,
  run: (request: A, state: State) => Change | undefined,
): Run => {
  const decode = Schema.decodeUnknownOption(schema);

  return (state, payload) =>
    Option.match(decode(payload), {
      onNone: () => undefined,
      onSome: (request) => run(request, state),
    });
};

const done = (type: ResponseType, modules: Partial<Modules>): Change => ({
  type,
  data: null,
  modules,
});

const within = (value: number, max: number) => value >= 0 && value <= max;

const audio = held(
  AudioControl,
  ({ id, volume, muted, default: main, output }, { base }) => {
    const { outputs, inputs, apps } = base.audio;

    const device = [...outputs, ...inputs].some((entry) => entry.id === id);

    // Moving an app to another output isn't one of the held changes
    if (
      output !== undefined ||
      (volume === undefined && muted === undefined && main !== true) ||
      (volume !== undefined && !within(volume, 100)) ||
      (!device && (main === true || !apps.some((app) => app.id === id)))
    ) {
      return undefined;
    }

    const set = <T extends Modules["audio"]["apps" | "outputs"][number]>(
      entry: T,
    ): T =>
      entry.id === id
        ? {
            ...entry,
            ...(volume !== undefined && { volume }),
            ...(muted !== undefined && { muted }),
          }
        : entry;

    const devices = (list: Modules["audio"]["outputs"]) => {
      const chosen = main === true && list.some((entry) => entry.id === id);

      return list.map((entry) =>
        set(chosen ? { ...entry, default: entry.id === id } : entry),
      );
    };

    return done("AUDIO_CONTROLLED", {
      audio: {
        outputs: devices(outputs),
        inputs: devices(inputs),
        apps: apps.map(set),
      },
    });
  },
);

const display = held(
  DisplayControl,
  ({ id, brightness, power_state }, { base }) => {
    const found = base.displays.find((entry) => entry.id === id);

    if (
      found === undefined ||
      (brightness === undefined && power_state === undefined) ||
      (brightness !== undefined &&
        (found.brightness === null || !within(brightness, 100))) ||
      (power_state !== undefined && found.power_state === null)
    ) {
      return undefined;
    }

    return done("DISPLAY_CONTROLLED", {
      displays: base.displays.map((entry) =>
        entry === found
          ? {
              ...entry,
              ...(brightness !== undefined && { brightness }),
              ...(power_state !== undefined && { power_state }),
            }
          : entry,
      ),
    });
  },
);

const powerProfile = held(PowerProfileRequest, ({ profile }, { base }) =>
  base.system.power_profiles.includes(profile)
    ? done("SYSTEM_POWER_PROFILE_SET", {
        system: { ...base.system, power_profile: profile },
      })
    : undefined,
);

const keepAwake = held(
  KeepAwakeRequest,
  ({ enabled, duration = 0 }, { base, time }) =>
    base.system.keep_awake === null || duration < 0
      ? undefined
      : done("SYSTEM_KEEP_AWAKE_SET", {
          system: {
            ...base.system,
            keep_awake: enabled,
            keep_awake_until:
              enabled && duration > 0 ? time / 1000 + duration : null,
          },
        }),
);

const bluetoothPower = held(
  BluetoothPowerRequest,
  ({ powered }, { base: { bluetooth } }) =>
    bluetooth.powered === null
      ? undefined
      : done("BLUETOOTH_POWER_SET", {
          bluetooth: {
            powered,
            // Turning the adapter off drops every device
            devices: powered
              ? bluetooth.devices
              : bluetooth.devices.map((device) => ({
                  ...device,
                  connected: false,
                })),
          },
        }),
);

const bluetoothDevice = (type: ResponseType, connected: boolean) =>
  held(BluetoothDeviceRequest, ({ address }, { base: { bluetooth } }) =>
    !bluetooth.devices.some((device) => device.address === address) ||
    (connected && bluetooth.powered !== true)
      ? undefined
      : done(type, {
          bluetooth: {
            ...bluetooth,
            devices: bluetooth.devices.map((device) =>
              device.address === address ? { ...device, connected } : device,
            ),
          },
        }),
  );

type Player = Modules["media"]["players"][number];

/** The fields a player and the module's own reading of it both have. */
type Playing = Partial<
  Pick<Player, "status" | "position" | "shuffle" | "repeat" | "volume">
>;

const VOLUME_STEP = 0.05;

/** What a control changes about `player`, as a Linux backend would. */
const playerChange = (
  { action, volume, shuffle, repeat }: typeof MediaControl.Type,
  player: Player,
  { shown, elapsed, muted }: State,
): Playing | undefined => {
  const playing = isPlaying(player.status);

  const position =
    shown.media.players.find((entry) => entry.id === player.id)?.position ??
    player.position;

  switch (action) {
    case "PLAY":
      // Carries on from where it stood, as if it had been there all along
      return {
        status: "PLAYING",
        position:
          playing || position === null || !player.duration
            ? player.position
            : position - elapsed,
      };
    case "PAUSE":
      return {
        status: "PAUSED",
        position: playing ? position : player.position,
      };
    case "SET_SHUFFLE":
      return shuffle === undefined || player.shuffle === null
        ? undefined
        : { shuffle };
    case "SET_REPEAT":
      return repeat === undefined || player.repeat === null
        ? undefined
        : { repeat };
    case "SET_VOLUME":
      if (
        volume === undefined ||
        player.volume === null ||
        !within(volume, 1)
      ) {
        return undefined;
      }

      muted.delete(player.id);

      return { volume };
    case "VOLUME_UP":
    case "VOLUME_DOWN": {
      if (player.volume === null) return undefined;

      muted.delete(player.id);

      const step = action === "VOLUME_UP" ? VOLUME_STEP : -VOLUME_STEP;

      return { volume: Math.min(1, Math.max(0, player.volume + step)) };
    }

    case "MUTE": {
      if (player.volume === null) return undefined;

      if (player.volume === 0) {
        const before = muted.get(player.id) ?? 0;

        muted.delete(player.id);

        return { volume: before };
      }

      muted.set(player.id, player.volume);

      return { volume: 0 };
    }

    default:
      return undefined;
  }
};

/** The player the module's own reading is of. */
export const reportedPlayer = (media: Modules["media"]): Player | undefined =>
  media.players.find((player) => player.id === media.player) ??
  media.players.find((player) => player.name === media.player) ??
  media.players[0];

const media = held(MediaControl, (request, state) => {
  const { media, audio } = state.base;
  const reported = reportedPlayer(media);

  const target =
    request.player === undefined
      ? reported
      : media.players.find((player) => player.id === request.player);

  if (target === undefined) return undefined;

  const change = playerChange(request, target, state);

  if (change === undefined) return undefined;

  const next = { ...target, ...change };

  const apps = audio.apps.map((app) =>
    change.status !== undefined && app.name === target.name
      ? { ...app, playing: isPlaying(next.status) }
      : app,
  );

  return done("MEDIA_CONTROLLED", {
    media: {
      ...media,
      ...(target === reported && change),
      updated_at: state.time / 1000,
      players: media.players.map((player) =>
        player === target ? next : player,
      ),
    },
    ...(!Equal.equals(apps, audio.apps) && {
      audio: { ...audio, apps },
    }),
  });
});

type Desktop = Modules["desktop"];

/** The desktop as it's reported with window titles turned off. */
const withoutTitles = (desktop: Desktop): Desktop =>
  desktop === null
    ? desktop
    : {
        ...desktop,
        windows: desktop.windows.map((window) => ({ ...window, title: null })),
        hyprland: desktop.hyprland && {
          ...desktop.hyprland,
          windows: Object.fromEntries(
            Object.entries(desktop.hyprland.windows).map(([id, window]) => [
              id,
              { ...window, initial_title: null },
            ]),
          ),
        },
      };

const settings = held(Settings, (next, { settings, start }) => {
  // Commands and media directories have their own controls, which are off
  if (
    !Equal.equals(next.commands, settings.commands) ||
    !Equal.equals(next.media, settings.media)
  ) {
    return undefined;
  }

  return {
    type: "SETTINGS_UPDATED",
    data: next,
    settings: next,
    modules:
      next.desktop.windowTitles === settings.desktop.windowTitles
        ? {}
        : {
            desktop: next.desktop.windowTitles
              ? start.desktop
              : withoutTitles(start.desktop),
          },
  };
});

export const changes = {
  AUDIO_CONTROL: audio,
  DISPLAY_CONTROL: display,
  SYSTEM_SET_POWER_PROFILE: powerProfile,
  SYSTEM_SET_KEEP_AWAKE: keepAwake,
  BLUETOOTH_SET_POWER: bluetoothPower,
  BLUETOOTH_CONNECT: bluetoothDevice("BLUETOOTH_CONNECTED", true),
  BLUETOOTH_DISCONNECT: bluetoothDevice("BLUETOOTH_DISCONNECTED", false),
  MEDIA_CONTROL: media,
  UPDATE_SETTINGS: settings,
} satisfies Record<string, Run>;
