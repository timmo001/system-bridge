import { describe, expect, test } from "bun:test";
import { join, resolve } from "node:path";

import { BunServices } from "@effect/platform-bun";
import {
  EventType,
  ModuleName,
  SystemBridgeWebSocket,
} from "@timmo001/effect-system-bridge";
import {
  Deferred,
  Effect,
  Fiber,
  FileSystem,
  Layer,
  Option,
  Redacted,
  type Schema,
  Stream,
  Struct,
} from "effect";
import { HttpClient, HttpClientRequest, HttpMethod } from "effect/http";
import * as Socket from "effect/socket/Socket";

import { startComputer } from "../src/demo/computer";
import { demoData } from "../src/demo/data";
import { changes } from "../src/demo/held";
import { fakeHttp } from "../src/demo/http";
import { liveModuleNames } from "../src/demo/live";
import { fakeSocket, held, reads, type Read } from "../src/demo/socket";
import { shareComputer, type SharedChange } from "../src/demo/shared";
import { readOnly, storagePrefix } from "../src/demo/words";

const openedAt = Date.UTC(2030, 0, 1);

type Bridge = typeof SystemBridgeWebSocket.Service;

/** Runs `use` with the real connector on the made-up computer's socket. */
const connected = <A, E>(
  computer: ReturnType<typeof startComputer>,
  use: (bridge: Bridge) => Effect.Effect<A, E>,
) =>
  SystemBridgeWebSocket.pipe(
    Effect.flatMap(use),
    Effect.provide(
      SystemBridgeWebSocket.layer({
        host: "workstation.example.test",
        port: 9170,
        secure: true,
        token: Redacted.make("demo"),
      }).pipe(
        Layer.provide(
          Layer.succeed(Socket.WebSocketConstructor, () =>
            fakeSocket(computer, { interval: 5 }),
          ),
        ),
      ),
    ),
    Effect.scoped,
    Effect.runPromise,
  );

/** Each read, asked through the connector, which decodes what comes back. */
const calls: Record<Read, (bridge: Bridge) => Effect.Effect<unknown, unknown>> =
  {
    GET_SETTINGS: (bridge) => bridge.getSettings,
    REGISTER_DATA_LISTENER: (bridge) =>
      bridge.registerDataListener(ModuleName.literals),
    GET_DATA: (bridge) => bridge.getData(ModuleName.literals),
    GET_HISTORY: (bridge) => bridge.getHistory(),
    GET_DISK_MOUNTS: (bridge) => bridge.getDiskMounts,
    GET_COMMAND_PREFABS: (bridge) => bridge.getCommandPrefabs,
    GET_DISCORD_SETUP: (bridge) => bridge.getDiscordSetup,
    GET_INPUT_STATUS: (bridge) => bridge.getInputStatus,
    CLIPBOARD_GET_TEXT: (bridge) => bridge.getClipboard,
    HYPRLAND_GET_OPTION: (bridge) =>
      bridge.hyprlandGetOption({ name: "animations:enabled" }),
    HYPRLAND_GET_CURSOR_POSITION: (bridge) => bridge.hyprlandGetCursorPosition,
    HYPRLAND_GET_LOG: (bridge) => bridge.hyprlandGetLog,
  };

describe("the made-up computer", () => {
  test.each([...reads])("%s decodes", async (read) => {
    const reply = await connected(startComputer(openedAt), calls[read]);

    if (read !== "REGISTER_DATA_LISTENER") expect(reply).toBeDefined();
  });

  test("its live updates and events decode", async () => {
    const seen = await connected(startComputer(openedAt), (bridge) =>
      Effect.gen(function* () {
        const modules = new Set<string>();
        const all = yield* Deferred.make<boolean>();

        const updates = yield* bridge.updates.pipe(
          Stream.runForEach((update) => {
            modules.add(update.module);

            return modules.size === liveModuleNames.length
              ? Deferred.succeed(all, true)
              : Effect.void;
          }),
          Effect.forkChild({ startImmediately: true }),
        );

        const hyprland = yield* bridge.hyprlandEvents.pipe(
          Stream.runHead,
          Effect.forkChild({ startImmediately: true }),
        );

        const notification = yield* bridge.notificationEvents.pipe(
          Stream.runHead,
          Effect.forkChild({ startImmediately: true }),
        );

        yield* bridge.registerDataListener(ModuleName.literals);
        yield* Deferred.await(all);
        yield* Fiber.interrupt(updates);

        return {
          modules: [...modules].sort(),
          hyprland: yield* Fiber.join(hyprland),
          notification: yield* Fiber.join(notification),
        };
      }).pipe(Effect.timeout("2 seconds")),
    );

    expect(seen.modules).toEqual([...liveModuleNames].sort());
    expect(Option.getOrUndefined(seen.hyprland)?.data).toBeString();
    expect(Option.getOrUndefined(seen.notification)?.title).toBeString();
  });

  test("is the same each time it's made", () => {
    expect(demoData(openedAt)).toEqual(demoData(openedAt));

    const first = startComputer(openedAt);
    const second = startComputer(openedAt);

    first.tick(openedAt + 2500);
    second.tick(openedAt + 2500);

    expect(first.modules()).toEqual(second.modules());
    expect(first.history()).toEqual(second.history());
  });

  test("history gains one reading a tick and honours since", () => {
    const computer = startComputer(openedAt);
    const newest = computer.history().cpu.at(-1)?.time;

    expect(newest).toBe(openedAt);
    expect(computer.history({ since: openedAt }).cpu).toEqual([]);

    computer.tick(openedAt + 2500);
    computer.tick(openedAt + 2500);

    const added = computer.history({ since: openedAt });

    expect(added.cpu.map((sample) => sample.time)).toEqual([openedAt + 2500]);
    expect(added.gpus[0]?.core_load).toHaveLength(1);
    expect(added.cpu[0]?.value).toBe(computer.modules().cpu.usage ?? -1);
    expect(computer.history({ modules: ["memory"] }).cpu).toEqual([]);
  });
});

/** The replies to one message sent straight to a signed-in socket. */
const send = (event: string, data: Schema.Json = {}) => {
  const socket = fakeSocket(startComputer(openedAt));

  return new Promise<unknown>((done) => {
    socket.addEventListener("open", () => {
      socket.send(JSON.stringify({ type: "auth", key: "demo" }));
      socket.send(JSON.stringify({ id: "1", event, data }));
    });
    socket.addEventListener("message", (message) => {
      socket.close();
      // The demo only ever sends text
      done(JSON.parse(String("data" in message ? message.data : "")));
    });
  });
};

const refusal = {
  id: "1",
  type: "ERROR",
  subtype: "BAD_REQUEST",
  message: readOnly,
};

/** A computer whose clock the test moves, and the connector on it. */
const made = () => {
  const clock = { time: openedAt };
  const computer = startComputer(openedAt, () => clock.time);

  return {
    clock,
    computer,
    ask: <A, E>(use: (bridge: Bridge) => Effect.Effect<A, E>) =>
      connected(computer, use),
  };
};

describe("held changes", () => {
  const { settings, modules } = demoData(openedAt);
  const speakers = modules.audio.outputs[0]?.id ?? "";
  const app = modules.audio.apps[0]?.id ?? "";

  test("a new computer starts with the original values", async () => {
    const { ask } = made();
    const original = startComputer(openedAt).modules();
    const data = structuredClone(demoData(openedAt));

    await ask((bridge) =>
      bridge.audioControl({ id: speakers, volume: 10, muted: true }),
    );
    await ask((bridge) => bridge.bluetoothSetPower({ powered: false }));

    const fresh = startComputer(openedAt);

    expect(fresh.modules()).toEqual(original);
    expect(fresh.settings()).toEqual(data.settings);
    // The data the changes start from is never written to
    expect(demoData(openedAt)).toEqual(data);
  });

  test("audio volume and mute, leaving history as it was", async () => {
    const { computer, ask } = made();
    const history = computer.history();

    await ask((bridge) =>
      bridge.audioControl({ id: speakers, volume: 10, muted: true }),
    );

    expect(computer.modules().audio.outputs[0]).toMatchObject({
      volume: 10,
      muted: true,
    });
    expect(computer.history()).toEqual(history);
  });

  test("a default device, in one place only", () => {
    const { audio } = demoData(openedAt).modules;
    const computer = startComputer(openedAt);

    const change = changes.AUDIO_CONTROL(
      {
        base: {
          ...computer.modules(),
          audio: {
            ...audio,
            outputs: [
              ...audio.outputs,
              { id: "other", name: "Other", default: false },
            ].map((output) => ({ volume: 1, muted: false, ...output })),
          },
        },
        shown: computer.modules(),
        start: demoData(openedAt).modules,
        settings: computer.settings(),
        time: openedAt,
        elapsed: 0,
        muted: new Map(),
      },
      { id: "other", default: true },
    );

    expect(
      change?.modules.audio?.outputs.filter((output) => output.default),
    ).toMatchObject([{ id: "other" }]);
    expect(change?.modules.audio?.inputs).toEqual(audio.inputs);
  });

  test("display brightness and power", async () => {
    const { computer, ask } = made();
    const id = computer.modules().displays[0]?.id ?? "";

    await ask((bridge) =>
      bridge.displayControl({ id, brightness: 20, power_state: "off" }),
    );

    expect(computer.modules().displays[0]).toMatchObject({
      brightness: 20,
      power_state: "off",
    });
  });

  test("power profile and keep awake, which runs out", async () => {
    const { computer, ask } = made();

    await ask((bridge) => bridge.setPowerProfile({ profile: "performance" }));
    await ask((bridge) => bridge.setKeepAwake({ enabled: true, duration: 60 }));

    expect(computer.modules().system).toMatchObject({
      power_profile: "performance",
      keep_awake: true,
      keep_awake_until: openedAt / 1000 + 60,
    });

    computer.tick(openedAt + 61_000);

    expect(computer.modules().system.keep_awake).toBe(false);
    expect(computer.modules().system.keep_awake_until).toBeNull();
  });

  test("Bluetooth off, on, connect and disconnect", async () => {
    const { computer, ask } = made();
    const address = computer.modules().bluetooth.devices[0]?.address ?? "";

    const connectedNow = () =>
      computer.modules().bluetooth.devices[0]?.connected;

    await ask((bridge) => bridge.bluetoothSetPower({ powered: false }));

    expect(computer.modules().bluetooth.powered).toBe(false);
    expect(
      computer.modules().bluetooth.devices.filter((device) => device.connected),
    ).toEqual([]);

    await ask((bridge) => bridge.bluetoothSetPower({ powered: true }));
    await ask((bridge) => bridge.bluetoothConnect({ address }));

    expect(connectedNow()).toBe(true);

    await ask((bridge) => bridge.bluetoothDisconnect({ address }));

    expect(connectedNow()).toBe(false);
  });

  test("a paused position stands still, then carries on", async () => {
    const { clock, computer, ask } = made();

    const positions = () => {
      const { position, players } = computer.modules().media;

      return [position, players[0]?.position];
    };

    const at = (seconds: number) => {
      clock.time = openedAt + seconds * 1000;
      computer.tick(clock.time);
    };

    const from = computer.modules().media.position ?? 0;

    const playingApp = () =>
      computer
        .modules()
        .audio.apps.find(
          (entry) => entry.name === computer.modules().media.players[0]?.name,
        )?.playing;

    await ask((bridge) => bridge.mediaControl("PLAY"));
    at(10);
    await ask((bridge) => bridge.mediaControl("PAUSE"));

    expect(computer.modules().media.status).toBe("PAUSED");
    expect(computer.modules().media.players[0]?.status).toBe("PAUSED");
    expect(playingApp()).toBe(false);

    at(100);

    expect(positions()).toEqual([from + 10, from + 10]);

    await ask((bridge) => bridge.mediaControl("PLAY"));
    at(105);

    expect(positions()).toEqual([from + 15, from + 15]);
    expect(playingApp()).toBe(true);
  });

  test("changes with their own times land the same in any order, once", () => {
    const first = startComputer(openedAt);
    const second = startComputer(openedAt);

    const asked = [
      ["MEDIA_CONTROL", { action: "PAUSE" }, 0],
      ["MEDIA_CONTROL", { action: "PLAY" }, 4200],
      ["MEDIA_CONTROL", { action: "VOLUME_UP" }, 6000],
      ["MEDIA_CONTROL", { action: "MUTE" }, 7000],
      ["SYSTEM_SET_KEEP_AWAKE", { enabled: true, duration: 60 }, 8000],
    ] as const;

    const make = (
      computer: typeof first,
      [event, request, after]: (typeof asked)[number],
    ) => computer.change(event, request, openedAt + after);

    for (const change of asked) make(first, change);

    first.tick(openedAt + 10_000);

    // Late, backwards, and each of them twice
    second.tick(openedAt + 10_000);

    for (const change of asked.toReversed()) make(second, change);

    for (const change of asked) {
      expect(make(second, change)).toBeUndefined();
    }

    expect(second.modules()).toEqual(first.modules());
    expect(second.modules().media.status).toBe("PLAYING");
    expect(second.modules().media.volume).toBe(0);

    // Before any reading, then with one from between two of the changes
    const ahead = startComputer(openedAt);
    const behind = startComputer(openedAt);

    for (const change of asked.slice(0, 3)) make(ahead, change);

    for (const change of asked.slice(0, 3).toReversed()) make(behind, change);

    expect(behind.modules()).toEqual(ahead.modules());

    ahead.tick(openedAt + 5000);
    behind.tick(openedAt + 5000);

    expect(behind.modules()).toEqual(ahead.modules());
  });

  test("media shuffle, repeat, volume and mute", async () => {
    const { computer, ask } = made();

    const both = () => {
      const { shuffle, repeat, volume, players } = computer.modules().media;

      expect(players[0]).toMatchObject({ shuffle, repeat, volume });

      return { shuffle, repeat, volume };
    };

    await ask((bridge) =>
      bridge.mediaControl({ action: "SET_SHUFFLE", shuffle: true }),
    );
    await ask((bridge) =>
      bridge.mediaControl({ action: "SET_REPEAT", repeat: "TRACK" }),
    );
    await ask((bridge) =>
      bridge.mediaControl({ action: "SET_VOLUME", volume: 0.4 }),
    );

    expect(both()).toEqual({ shuffle: true, repeat: "TRACK", volume: 0.4 });

    await ask((bridge) => bridge.mediaControl("MUTE"));

    expect(both().volume).toBe(0);

    await ask((bridge) => bridge.mediaControl("MUTE"));

    expect(both().volume).toBe(0.4);
  });

  test("saved settings, telling the page they changed", async () => {
    const { computer, ask } = made();

    const changed = await ask((bridge) =>
      Effect.gen(function* () {
        const next = yield* bridge.settingsChanges.pipe(
          Stream.runHead,
          Effect.forkChild({ startImmediately: true }),
        );

        const current = yield* bridge.getSettings;

        yield* bridge.updateSettings(
          Struct.assign(current, {
            autostart: false,
            desktop: Struct.assign(current.desktop, { windowTitles: false }),
          }),
        );

        return yield* Fiber.join(next);
      }).pipe(Effect.timeout("2 seconds")),
    );

    expect(Option.getOrUndefined(changed)?.autostart).toBe(false);
    expect((await ask((bridge) => bridge.getSettings)).autostart).toBe(false);
    expect(
      computer.modules().desktop?.windows.map((window) => window.title),
    ).not.toContainEqual(expect.any(String));
  });

  test("sends the changed module straight away", async () => {
    const { ask } = made();

    const update = await ask((bridge) =>
      Effect.gen(function* () {
        const seen = yield* bridge.updates.pipe(
          Stream.filter((update) => update.module === "bluetooth"),
          Stream.runHead,
          Effect.forkChild({ startImmediately: true }),
        );

        // Bluetooth isn't a module that moves, so only a change sends it
        yield* bridge.registerDataListener(["bluetooth"]);
        yield* bridge.bluetoothSetPower({ powered: false });

        return yield* Fiber.join(seen);
      }).pipe(Effect.timeout("2 seconds")),
    );

    expect(Option.getOrUndefined(update)?.data).toMatchObject({
      powered: false,
    });
  });

  test.each([
    ["AUDIO_CONTROL", { id: "nothing", volume: 1 }],
    ["AUDIO_CONTROL", { id: speakers }],
    ["AUDIO_CONTROL", { id: speakers, volume: 101 }],
    ["AUDIO_CONTROL", { id: app, default: true }],
    ["AUDIO_CONTROL", { id: app, output: speakers }],
    ["DISPLAY_CONTROL", { id: "nothing", brightness: 1 }],
    ["SYSTEM_SET_POWER_PROFILE", { profile: "nothing" }],
    ["SYSTEM_SET_KEEP_AWAKE", { enabled: true, duration: -1 }],
    ["BLUETOOTH_CONNECT", { address: "nothing" }],
    ["BLUETOOTH_DISCONNECT", { address: "nothing" }],
    ["MEDIA_CONTROL", { action: "NEXT" }],
    ["MEDIA_CONTROL", { action: "PREVIOUS" }],
    ["MEDIA_CONTROL", { action: "STOP" }],
    ["MEDIA_CONTROL", { action: "SEEK", position: 1 }],
    ["MEDIA_CONTROL", { action: "PAUSE", player: "nothing" }],
    [
      "UPDATE_SETTINGS",
      Struct.assign(settings, { commands: { allowlist: [] } }),
    ],
    [
      "UPDATE_SETTINGS",
      Struct.assign(settings, { media: { directories: [] } }),
    ],
    ["UPDATE_SETTINGS", { autostart: false }],
  ])("refuses %s %j", async (event, data) => {
    expect(modules.bluetooth.powered).toBe(true);
    expect(await send(event, data)).toEqual(refusal);
  });
});

describe("on a stage", () => {
  /** A frame's own copy of the shared computer, and what it told the stage. */
  const frame = (clock: { time: number }, every?: number) => {
    const told: { change: SharedChange; at: number }[] = [];

    const shared = shareComputer({
      start: openedAt,
      now: () => clock.time,
      tell: (change, at) => told.push({ change, at }),
      ...(every !== undefined && { every }),
    });

    return { told, shared, computer: shared.computer };
  };

  const nothing = () => undefined;

  const play = { event: "MEDIA_CONTROL", request: { action: "PLAY" } } as const;

  const quieter = {
    event: "MEDIA_CONTROL",
    request: { action: "VOLUME_DOWN" },
  } as const;

  test("starts paused, and nothing moves before the first change", () => {
    const clock = { time: openedAt };
    const { shared, computer } = frame(clock);
    const before = computer.modules();

    expect(before.media.status).toBe("PAUSED");

    clock.time += 60_000;
    shared.listen({ read: nothing, changed: nothing })();

    expect(computer.modules()).toBe(before);
  });

  test("frames agree, a late one too, and a change never goes back", () => {
    const clock = { time: openedAt + 3100 };
    const phone = frame(clock);
    const computer = frame(clock);

    phone.shared.change(play);
    clock.time += 7;
    computer.shared.apply(phone.told[0]?.change, phone.told[0]?.at ?? 0);

    // The first reading, of a moment before the press, doesn't undo it
    expect(phone.computer.modules().media.position).toBe(
      startComputer(openedAt).modules().media.position,
    );

    expect(computer.told).toEqual([]);
    expect(computer.computer.modules()).toEqual(phone.computer.modules());

    clock.time += 20_000;
    computer.shared.change(quieter);
    phone.shared.apply(quieter, clock.time);

    // Both take the readings due at the next moment
    const late = frame(clock);

    for (const { change, at } of [...phone.told, ...computer.told]) {
      late.shared.apply(change, at);
    }

    expect(phone.told).toHaveLength(1);
    expect(late.told).toEqual([]);

    for (const { computer: other } of [phone, late]) {
      expect(other.modules()).toEqual(computer.computer.modules());
      expect(other.history()).toEqual(computer.computer.history());
    }
  });

  test("a malformed change does nothing", () => {
    const { shared, computer } = frame({ time: openedAt + 5000 });
    const before = computer.modules();

    for (const [change, at] of [
      [undefined, openedAt],
      ["PLAY", openedAt],
      [{ event: "SYSTEM_SHUTDOWN", request: {} }, openedAt],
      [{ event: "toString", request: {} }, openedAt],
      [{ event: "MEDIA_CONTROL", request: { action: "DANCE" } }, openedAt],
      [{ event: "MEDIA_CONTROL" }, openedAt],
      [play, Number.NaN],
      [play, openedAt - 1],
    ] as const) {
      expect(shared.apply(change, at)).toBeUndefined();
    }

    expect(computer.modules()).toBe(before);
  });

  test("less motion means no readings, only changes", () => {
    const clock = { time: openedAt + 60_000 };

    const shared = shareComputer({
      start: openedAt,
      now: () => clock.time,
      still: () => true,
      tell: nothing,
    });

    const usage = shared.computer.modules().cpu;

    shared.change(play);

    expect(shared.computer.modules().media.status).toBe("PLAYING");
    expect(shared.computer.modules().cpu).toBe(usage);
  });

  test("the page hears the stage's changes, and no timed notices", async () => {
    const { shared, computer } = frame({ time: openedAt + 60_000 }, 5);
    const socket = fakeSocket(computer, { interval: 1, shared });
    const heard: string[] = [];

    await new Promise<void>((done) => {
      socket.addEventListener("open", () => done());
    });

    socket.addEventListener("message", (message) => {
      heard.push(String("data" in message ? message.data : ""));
    });
    socket.send(JSON.stringify({ type: "auth", key: "demo" }));
    socket.send(
      JSON.stringify({
        id: "1",
        event: "REGISTER_DATA_LISTENER",
        data: { modules: ["media"] },
      }),
    );
    shared.apply(play, openedAt + 50_000);
    await Bun.sleep(50);
    socket.close();

    expect(heard.some((text) => text.includes('"PLAYING"'))).toBe(true);
    expect(heard.some((text) => text.includes("NOTIFICATION_SENT"))).toBe(
      false,
    );
  });
});

describe("read only", () => {
  const refused = EventType.literals.filter(
    (event) =>
      !reads.some((read) => read === event) &&
      !held.some((change) => change === event),
  );

  test.each([...refused, "toString"])("refuses %s", async (event) => {
    expect(await send(event)).toEqual(refusal);
  });

  const paths = [
    "/api/releases",
    "/api/keys",
    "/api/push/subscriptions",
    "/api/push/preferences",
    "/api/pair",
    "/api/pair/code",
  ];

  const request = (method: HttpMethod.HttpMethod, path: string) =>
    fakeHttp(startComputer(openedAt))
      .execute(
        HttpClientRequest.make(method)(
          `https://workstation.example.test:9170${path}`,
        ),
      )
      .pipe(
        Effect.flatMap((response) =>
          Effect.map(response.json, (body) => ({
            status: response.status,
            body,
          })),
        ),
        Effect.provideService(HttpClient.TracerPropagationEnabled, false),
        Effect.runPromise,
      );

  test.each([...HttpMethod.all].filter((method) => method !== "GET"))(
    "refuses %s",
    async (method) => {
      for (const path of paths) {
        const response = await request(method, path);

        expect(response.status).toBe(403);

        // A HEAD answer has no body to say why in
        if (method !== "HEAD") {
          expect(response.body).toEqual({ error: readOnly });
        }
      }
    },
  );

  test("answers the reads over HTTP", async () => {
    for (const path of paths.slice(0, 3)) {
      expect((await request("GET", path)).status).toBe(200);
    }
  });
});

const root = resolve(import.meta.dirname, "..");

/** Whether any file built into `directory` has the demo's marker in it. */
const marked = (directory: string) =>
  Effect.gen(function* () {
    const fs = yield* FileSystem.FileSystem;
    const names = yield* fs.readDirectory(directory, { recursive: true });
    let files = 0;

    for (const name of names) {
      const file = join(directory, name);

      if ((yield* fs.stat(file)).type !== "File") continue;

      files += 1;

      const content = yield* fs.readFileString(file);

      if (content.includes(storagePrefix.slice(0, -1))) return true;
    }

    // An empty build would pass for one without the demo
    expect(files).toBeGreaterThan(0);

    return false;
  }).pipe(Effect.provide(BunServices.layer), Effect.runPromise);

// Run after both builds, as `mise run test:client:web` does
describe("the builds", () => {
  test("only the demo's has the demo in it", async () => {
    expect(await marked(resolve(root, "../../docs/public/embeds/demo"))).toBe(
      true,
    );
    expect(await marked(resolve(root, "dist"))).toBe(false);
  });
});
