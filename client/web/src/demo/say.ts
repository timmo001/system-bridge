/** One plain sentence on a change, for the stage's status line. */
import { Option, Schema } from "effect";

import type { Computer } from "./computer";
import { reportedPlayer, type Payload } from "./held";
import type { SharedChange } from "./shared";

/** The fields of every request but the settings, which change as a whole. */
const Asked = Schema.Struct({
  action: Schema.optionalKey(Schema.String),
  address: Schema.optionalKey(Schema.String),
  brightness: Schema.optionalKey(Schema.Number),
  default: Schema.optionalKey(Schema.Boolean),
  enabled: Schema.optionalKey(Schema.Boolean),
  id: Schema.optionalKey(Schema.String),
  muted: Schema.optionalKey(Schema.Boolean),
  player: Schema.optionalKey(Schema.String),
  power_state: Schema.optionalKey(Schema.String),
  powered: Schema.optionalKey(Schema.Boolean),
  profile: Schema.optionalKey(Schema.String),
  repeat: Schema.optionalKey(Schema.String),
  shuffle: Schema.optionalKey(Schema.Boolean),
  volume: Schema.optionalKey(Schema.Number),
});

type Asked = typeof Asked.Type;

const decodeAsked = Schema.decodeUnknownOption(Asked);

/** What a change that's been made asked for. */
export const askedFor = (request: Payload): Asked =>
  Option.getOrElse(decodeAsked(request), () => ({}));

const percent = (value: number) => `${Math.round(value)}%`;

const media = (asked: Asked, { media }: ReturnType<Computer["modules"]>) => {
  const player =
    media.players.find(({ id }) => id === asked.player) ??
    reportedPlayer(media);

  const title = player?.title ?? player?.name ?? "the music";
  const volume = percent((player?.volume ?? 0) * 100);

  switch (asked.action) {
    case "PLAY":
      return `Playing ${title}`;
    case "PAUSE":
      return `Paused ${title}`;
    case "VOLUME_UP":
      return `Turned up to ${volume}`;
    case "VOLUME_DOWN":
      return `Turned down to ${volume}`;
    case "SET_VOLUME":
      return `Volume set to ${volume}`;
    case "MUTE":
      return player?.volume === 0 ? `Muted ${title}` : `Unmuted ${title}`;
    case "SET_SHUFFLE":
      return `Shuffle turned ${asked.shuffle ? "on" : "off"}`;
    case "SET_REPEAT":
      return asked.repeat === "NONE"
        ? "Repeat turned off"
        : `Repeating ${asked.repeat === "TRACK" ? "this track" : "every track"}`;
    default:
      return "Changed the music";
  }
};

const audio = (asked: Asked, { audio }: ReturnType<Computer["modules"]>) => {
  const { outputs, inputs, apps } = audio;

  const name =
    [...outputs, ...inputs, ...apps].find(({ id }) => id === asked.id)?.name ??
    "The sound";

  if (asked.default) return `Switched to ${name}`;

  if (asked.muted !== undefined) {
    return `${asked.muted ? "Muted" : "Unmuted"} ${name}`;
  }

  return `${name} set to ${percent(asked.volume ?? 0)}`;
};

const display = (
  asked: Asked,
  { displays }: ReturnType<Computer["modules"]>,
) => {
  const name =
    displays.find(({ id }) => id === asked.id)?.name ?? "The display";

  return asked.brightness === undefined
    ? `${name} turned ${asked.power_state === "on" ? "on" : "off"}`
    : `${name} brightness set to ${percent(asked.brightness)}`;
};

const happened = (
  { event, request }: SharedChange,
  modules: ReturnType<Computer["modules"]>,
): string => {
  const asked = askedFor(request);

  const device = () =>
    modules.bluetooth.devices.find(({ address }) => address === asked.address)
      ?.name ?? "a Bluetooth device";

  switch (event) {
    case "MEDIA_CONTROL":
      return media(asked, modules);
    case "AUDIO_CONTROL":
      return audio(asked, modules);
    case "DISPLAY_CONTROL":
      return display(asked, modules);
    case "SYSTEM_SET_POWER_PROFILE":
      return `Power profile set to ${(asked.profile ?? "").replaceAll("-", " ")}`;
    case "SYSTEM_SET_KEEP_AWAKE":
      return asked.enabled
        ? "Keeping the computer awake"
        : "Letting the computer sleep again";
    case "BLUETOOTH_SET_POWER":
      return `Bluetooth turned ${asked.powered ? "on" : "off"}`;
    case "BLUETOOTH_CONNECT":
      return `Connected ${device()}`;
    case "BLUETOOTH_DISCONNECT":
      return `Disconnected ${device()}`;
    case "UPDATE_SETTINGS":
      return "Changed the settings";
  }
};

/** `change`, made in the frame `frame`, once `modules` show it. */
export const say = (
  change: SharedChange,
  modules: ReturnType<Computer["modules"]>,
  frame: string,
) =>
  frame === "phone" || frame === "computer"
    ? `${happened(change, modules)}, from the ${frame}.`
    : `${happened(change, modules)}.`;
