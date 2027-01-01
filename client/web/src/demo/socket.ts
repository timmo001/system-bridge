/**
 * The made-up computer's WebSocket. The real connector sits on top, so every
 * message is checked in both directions.
 */
import {
  ModuleName,
  type EventType,
  type ResponseSubtype,
  type ResponseType,
} from "@timmo001/effect-system-bridge";
import { Schema } from "effect";
import type * as Socket from "effect/socket/Socket";

import type { Computer } from "./computer";
import type { DemoData, Modules } from "./data";
import type { changes } from "./held";
import type { History } from "./live";
import { liveModuleNames } from "./live";
import type { Shared } from "./shared";
import { readOnly } from "./words";

/** The only events the demo answers. Every other one is refused. */
export const reads = [
  "GET_SETTINGS",
  "REGISTER_DATA_LISTENER",
  "GET_DATA",
  "GET_HISTORY",
  "GET_DISK_MOUNTS",
  "GET_COMMAND_PREFABS",
  "GET_DISCORD_SETUP",
  "GET_INPUT_STATUS",
  "CLIPBOARD_GET_TEXT",
  "HYPRLAND_GET_OPTION",
  "HYPRLAND_GET_CURSOR_POSITION",
  "HYPRLAND_GET_LOG",
] as const satisfies readonly EventType[];

export type Read = (typeof reads)[number];

const isRead = (event: string): event is Read =>
  reads.some((read) => read === event);

/**
 * The changes it makes, held in memory until the page is reloaded. Nothing
 * else changes anything.
 */
export const held = [
  "AUDIO_CONTROL",
  "DISPLAY_CONTROL",
  "SYSTEM_SET_POWER_PROFILE",
  "SYSTEM_SET_KEEP_AWAKE",
  "BLUETOOTH_SET_POWER",
  "BLUETOOTH_CONNECT",
  "BLUETOOTH_DISCONNECT",
  "MEDIA_CONTROL",
  "UPDATE_SETTINGS",
] as const satisfies readonly (EventType & keyof typeof changes)[];

export type Held = (typeof held)[number];

const isHeld = (event: string): event is Held =>
  held.some((change) => change === event);

/** Everything a message from the made-up computer can carry. */
type Payload =
  | DemoData["settings"]
  | DemoData["diskMounts"]
  | DemoData["commandPrefabs"]
  | DemoData["discordSetup"]
  | DemoData["inputStatus"]
  | DemoData["clipboard"]
  | DemoData["hyprlandReads"]["option"]
  | DemoData["hyprlandReads"]["cursor"]
  | DemoData["hyprlandReads"]["log"]
  | DemoData["hyprlandEvents"][number]
  | DemoData["notifications"][number]
  | Modules[keyof Modules]
  | History
  | null;

interface Message {
  readonly id: string | undefined;
  readonly type: ResponseType;
  readonly subtype: ResponseSubtype;
  readonly message?: string;
  readonly module?: ModuleName;
  readonly data?: Payload;
}

/** A message from the page. */
const decodeEnvelope = Schema.decodeUnknownSync(
  Schema.fromJsonString(
    Schema.Struct({
      type: Schema.optionalKey(Schema.String),
      id: Schema.optionalKey(Schema.String),
      event: Schema.optionalKey(Schema.String),
      data: Schema.optionalKey(Schema.Json),
    }),
  ),
);

const Request = Schema.Struct({
  modules: Schema.optionalKey(Schema.Array(ModuleName)),
  since: Schema.optionalKey(Schema.Number),
  name: Schema.optionalKey(Schema.String),
});

type Request = typeof Request.Type;

const decodeRequest = Schema.decodeUnknownSync(Request);

interface Connection {
  readonly computer: Computer;
  readonly send: (message: Message) => void;
  /** Starts live updates for these modules. */
  readonly listen: (modules: readonly ModuleName[]) => void;
}

type Reply = (type: ResponseType, data?: Payload) => void;

const moduleUpdate = (computer: Computer, module: ModuleName): Message => ({
  id: "system",
  type: "DATA_UPDATE",
  subtype: "NONE",
  module,
  data: computer.modules()[module] ?? null,
});

const answers: Record<
  Read,
  (reply: Reply, request: Request, connection: Connection) => void
> = {
  GET_SETTINGS: (reply, _, { computer }) =>
    reply("SETTINGS_RESULT", computer.settings()),
  REGISTER_DATA_LISTENER: (reply, { modules = [] }, { listen }) => {
    reply("DATA_LISTENER_REGISTERED");
    listen(modules);
  },
  GET_DATA: (reply, { modules = [] }, { computer, send }) => {
    reply("DATA_GET");

    for (const module of modules) send(moduleUpdate(computer, module));
  },
  GET_HISTORY: (reply, { since, modules }, { computer }) =>
    reply("HISTORY", computer.history({ since, modules })),
  GET_DISK_MOUNTS: (reply, _, { computer }) =>
    reply("DISK_MOUNTS", computer.data.diskMounts),
  GET_COMMAND_PREFABS: (reply, _, { computer }) =>
    reply("COMMAND_PREFABS", computer.data.commandPrefabs),
  GET_DISCORD_SETUP: (reply, _, { computer }) =>
    reply("DISCORD_SETUP", computer.data.discordSetup),
  GET_INPUT_STATUS: (reply, _, { computer }) =>
    reply("INPUT_STATUS", computer.data.inputStatus),
  CLIPBOARD_GET_TEXT: (reply, _, { computer }) =>
    reply("CLIPBOARD_TEXT", computer.data.clipboard),
  HYPRLAND_GET_OPTION: (reply, { name }, { computer }) => {
    const { option } = computer.data.hyprlandReads;

    reply(
      "HYPRLAND_OPTION",
      Object.assign({}, option, { name: name ?? option.name }),
    );
  },
  HYPRLAND_GET_CURSOR_POSITION: (reply, _, { computer }) =>
    reply("HYPRLAND_CURSOR_POSITION", computer.data.hyprlandReads.cursor),
  HYPRLAND_GET_LOG: (reply, _, { computer }) =>
    reply("HYPRLAND_LOG", computer.data.hyprlandReads.log),
};

/** How often the figures move, and every how many of those an event comes. */
const TICK = 2500;
const EVENT_EVERY = 3;

type Listener = Parameters<Socket.WebSocketLike["addEventListener"]>[1];

export const fakeSocket = (
  computer: Computer,
  {
    interval = TICK,
    shared,
  }: {
    readonly interval?: number;
    /** The computer other frames show too, on a docs page's stage. */
    readonly shared?: Shared | undefined;
  } = {},
): Socket.WebSocketLike => {
  const listeners = new Map<string, Set<Listener>>();
  const listening = new Set<ModuleName>();
  let timer: ReturnType<typeof setInterval> | undefined;
  let leave: (() => void) | undefined;
  let readyState = 0;
  let signedIn = false;
  let ticks = 0;

  const emit = (type: string, event: Parameters<Listener>[0]) => {
    for (const listener of [...(listeners.get(type) ?? [])]) listener(event);
  };

  const send = (message: Message) => {
    const data = JSON.stringify(message);

    queueMicrotask(() => {
      if (readyState === 1) emit("message", { data });
    });
  };

  const event = (type: ResponseType, data: Payload) =>
    send({ id: "system", type, subtype: "NONE", data });

  const update = (modules: readonly ModuleName[]) => {
    for (const module of modules) {
      if (listening.has(module)) send(moduleUpdate(computer, module));
    }
  };

  const push = (change: NonNullable<ReturnType<Computer["change"]>>) => {
    update(change.names);

    // A backend tells every page the settings changed, the one saving too
    if (change.settings) event("SETTINGS_CHANGED", change.settings);
  };

  const tick = () => {
    computer.tick(Date.now());
    update(liveModuleNames);

    // In turn for as long as the page is open, as it only hears them once the
    // part that lists them is on screen
    if (++ticks % EVENT_EVERY !== 0) return;

    const turn = ticks / EVENT_EVERY - 1;
    const { hyprlandEvents, notifications } = computer.data;
    const hyprland = hyprlandEvents[turn % hyprlandEvents.length];
    const notification = notifications[turn % notifications.length];

    if (hyprland) event("HYPRLAND_EVENT", hyprland);

    if (notification) event("NOTIFICATION_SENT", notification);
  };

  const connection: Connection = {
    computer,
    send,
    listen: (modules) => {
      for (const module of modules) listening.add(module);

      if (shared === undefined) {
        timer ??= setInterval(tick, interval);

        return;
      }

      // On a stage the frames move together, and no timed notices come
      leave ??= shared.listen({
        read: () => update(liveModuleNames),
        changed: push,
      });
    },
  };

  const receive = (raw: string) => {
    const message = decodeEnvelope(raw);

    // Any key signs in, and a real backend says nothing back
    if (!signedIn && message.type === "auth") {
      signedIn = true;

      return;
    }

    const { id, event: name = "" } = message;

    const reply: Reply = (type, data) =>
      send({ id, type, subtype: "NONE", data });

    if (signedIn && isRead(name)) {
      answers[name](reply, decodeRequest(message.data ?? {}), connection);

      return;
    }

    const make = (event: Held) =>
      shared === undefined
        ? computer.change(event, message.data)
        : shared.change({ event, request: message.data ?? null });

    const change = signedIn && isHeld(name) ? make(name) : undefined;

    if (change === undefined) {
      send({ id, type: "ERROR", subtype: "BAD_REQUEST", message: readOnly });

      return;
    }

    reply(change.type, change.data);
    push(change);
  };

  queueMicrotask(() => {
    if (readyState !== 0) return;

    readyState = 1;
    emit("open", {});
  });

  return {
    get readyState() {
      return readyState;
    },
    addEventListener: (type, listener, options) => {
      const set = listeners.get(type) ?? new Set();

      listeners.set(type, set);

      if (!options?.once) {
        set.add(listener);

        return;
      }

      const once: Listener = (event) => {
        set.delete(once);
        listener(event);
      };

      set.add(once);
    },
    removeEventListener: (type, listener) => {
      listeners.get(type)?.delete(listener);
    },
    send: (data) => receive(String(data)),
    close: (code = 1000, reason = "") => {
      clearInterval(timer);
      timer = undefined;
      leave?.();
      leave = undefined;

      if (readyState === 3) return;

      readyState = 3;
      emit("close", { code, reason });
    },
  };
};
