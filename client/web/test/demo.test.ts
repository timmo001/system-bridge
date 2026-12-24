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
  Stream,
} from "effect";
import { HttpClient, HttpClientRequest, HttpMethod } from "effect/http";
import * as Socket from "effect/socket/Socket";

import { startComputer } from "../src/demo/computer";
import { demoData } from "../src/demo/data";
import { fakeHttp } from "../src/demo/http";
import { liveModuleNames } from "../src/demo/live";
import { fakeSocket, reads, type Read } from "../src/demo/socket";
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
const send = (event: string) => {
  const socket = fakeSocket(startComputer(openedAt));

  return new Promise<unknown>((done) => {
    socket.addEventListener("open", () => {
      socket.send(JSON.stringify({ type: "auth", key: "demo" }));
      socket.send(JSON.stringify({ id: "1", event, data: {} }));
    });
    socket.addEventListener("message", (message) => {
      socket.close();
      // The demo only ever sends text
      done(JSON.parse(String("data" in message ? message.data : "")));
    });
  });
};

describe("read only", () => {
  const refused = EventType.literals.filter(
    (event) => !reads.some((read) => read === event),
  );

  test.each([...refused, "toString"])("refuses %s", async (event) => {
    expect(await send(event)).toEqual({
      id: "1",
      type: "ERROR",
      subtype: "BAD_REQUEST",
      message: readOnly,
    });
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
