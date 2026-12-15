import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { Duration, Effect, Fiber, Redacted, Schema, Stream } from "effect";
import { SystemBridgeWebSocket } from "../src/index.js";

const token = "test-token";

const battery = {
  is_charging: true,
  percentage: 55,
  time_remaining: null,
  state: "charging",
  power: 30,
  voltage: 12.6,
  ac_connected: true,
  batteries: [],
};

const memory = {
  swap: {
    total: 2,
    used: 1,
    free: 1,
    percent: 50,
    sin: 0,
    sout: 0,
  },
  virtual: {
    total: 4,
    available: 2,
    percent: 50,
    used: 2,
    free: 2,
    active: 1,
    inactive: 1,
    buffers: 0,
    cached: 0,
    wired: 0,
    shared: 0,
  },
};

type Json = Schema.Json;

const BackendRequest = Schema.fromJsonString(
  Schema.Struct({
    id: Schema.String,
    event: Schema.String,
    data: Schema.Struct({
      modules: Schema.optionalKey(Schema.Array(Schema.String)),
      clientId: Schema.optionalKey(Schema.String),
      clientSecret: Schema.optionalKey(Schema.String),
    }),
  }),
);

type BackendRequest = typeof BackendRequest.Type;

interface Reply {
  readonly id: string;
  readonly type: string;
  readonly subtype?: string;
  readonly message?: string;
  readonly module?: string;
  readonly data?: Json;
}

const update = (module: string, data: Json): Reply => ({
  id: "system",
  type: "DATA_UPDATE",
  subtype: "NONE",
  module,
  data,
});

const moduleData = new Map<string, Json>([
  ["battery", battery],
  ["memory", memory],
]);

/** What the fake backend sends back for each request. */
const repliesFor = (request: BackendRequest): ReadonlyArray<Reply> => {
  const { id } = request;

  switch (request.event) {
    case "GET_DATA":
      return [
        { id, type: "DATA_GET", subtype: "NONE" },
        { id, type: "NOT_RELATED", subtype: "NONE" },
        ...(request.data.modules ?? []).map((module) =>
          update(module, moduleData.get(module) ?? null),
        ),
      ];
    case "REGISTER_DATA_LISTENER":
      return [
        { id, type: "DATA_LISTENER_REGISTERED", subtype: "NONE" },
        update("battery", null),
        update("battery", { broken: true }),
        update("battery", battery),
      ];
    case "COMMAND_EXECUTE":
      return [
        { id, type: "COMMAND_EXECUTING", subtype: "NONE" },
        {
          id,
          type: "COMMAND_COMPLETED",
          subtype: "NONE",
          data: { commandID: "build", exitCode: 0, stdout: "ok", stderr: "" },
        },
      ];
    case "SERVICE_ACTION":
      return [
        { id, type: "SERVICE_ACTION_RUNNING", subtype: "NONE" },
        // The result goes to every client, under the sender's id
        {
          id,
          type: "SERVICE_ACTION_COMPLETED",
          subtype: "NONE",
          data: {
            provider: "dot",
            item: "backup",
            action: "start",
            ok: true,
            summary: "Started",
            output: "Started\n",
          },
        },
      ];
    case "GET_COMMAND_PREFABS":
      return [
        {
          id,
          type: "COMMAND_PREFABS",
          subtype: "NONE",
          data: [
            {
              id: "lock",
              name: "Lock screen",
              description: "Lock the screen",
              available: false,
              command: "",
              arguments: [],
              reason: "install loginctl to use Lock screen",
            },
          ],
        },
      ];
    case "GET_FILES":
      return [{ id, type: "FILES", subtype: "NONE", data: null }];
    case "MEDIA_CONTROL":
      return [
        {
          id,
          type: "ERROR",
          subtype: "INVALID_ACTION",
          message: "Invalid action",
        },
      ];
    case "UPDATE_DISCORD_SETUP":
      return [
        {
          id,
          type: "DISCORD_SETUP_UPDATED",
          subtype: "NONE",
          data: {
            // Echoes whether the secret arrived unwrapped, without sending it
            configured: request.data.clientSecret === "shh",
            clientId: request.data.clientId ?? "",
            redirectUri: "http://localhost",
            running: true,
            connected: false,
            authenticated: false,
            error: "",
          },
        },
      ];
    case "VALIDATE_DIRECTORY":
      return [
        {
          id,
          type: "DIRECTORY_VALIDATED",
          subtype: "NONE",
          data: { valid: true },
        },
      ];
    case "GET_FILE":
      // filesystem.FileInfo, not a GET_FILES item
      return [
        {
          id,
          type: "FILE",
          subtype: "NONE",
          data: {
            name: "notes.txt",
            path: "/tmp/notes.txt",
            size: 12,
            modified: 1700000000000,
            extension: "txt",
            mime_type: "text/plain; charset=utf-8",
          },
        },
      ];
    case "NOTIFICATION":
      // The sender's reply, then the broadcast to every client
      return [
        {
          id,
          type: "NOTIFICATION_SENT",
          subtype: "NONE",
          data: { id: 7, title: "Title", message: "Message" },
        },
        {
          id: "system",
          type: "NOTIFICATION_SENT",
          subtype: "NONE",
          data: {
            id: 7,
            title: "Title",
            message: "Message",
            buttons: [{ id: "snooze", label: "Snooze" }],
          },
        },
        {
          id: "system",
          type: "NOTIFICATION_CLOSED",
          subtype: "NONE",
          data: { id: 7, reason: "dismissed" },
        },
      ];
    default:
      return [];
  }
};

let server: ReturnType<typeof Bun.serve>;

const signedIn = new WeakSet();

beforeAll(() => {
  server = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    fetch: (request, bunServer) =>
      bunServer.upgrade(request, { data: undefined })
        ? undefined
        : new Response("Upgrade required", { status: 426 }),
    websocket: {
      message: (ws, message) => {
        const frame = Schema.decodeUnknownSync(
          Schema.fromJsonString(
            Schema.Struct({
              type: Schema.optionalKey(Schema.String),
              key: Schema.optionalKey(Schema.String),
            }),
          ),
        )(String(message));

        // The first message signs the connection in with its key. A wrong
        // one is answered, then the socket is closed, as the backend does
        if (frame.type === "auth") {
          if (frame.key === token) {
            signedIn.add(ws);
          } else {
            ws.send(
              JSON.stringify({
                id: "",
                type: "ERROR",
                subtype: "BAD_KEY",
                message: "Invalid key",
              }),
            );
            ws.close();
          }

          return;
        }

        const request = Schema.decodeSync(BackendRequest)(String(message));

        if (request.event === "EXIT_APPLICATION") {
          ws.close();

          return;
        }

        if (!signedIn.has(ws)) return;

        for (const reply of repliesFor(request)) {
          ws.send(JSON.stringify(reply));
        }
      },
    },
  });
});

afterAll(() => server.stop(true));

const run = <A, E>(
  effect: Effect.Effect<A, E, SystemBridgeWebSocket>,
  options: {
    readonly token?: string;
    readonly dataTimeout?: Duration.Input;
  } = {},
) =>
  Effect.runPromise(
    effect.pipe(
      Effect.provide(
        SystemBridgeWebSocket.layerGlobal({
          host: "127.0.0.1",
          port: server.port ?? 0,
          token: Redacted.make(options.token ?? token),
          requestTimeout: "500 millis",
          dataTimeout: options.dataTimeout ?? "500 millis",
        }),
      ),
    ),
  );

describe("SystemBridgeWebSocket", () => {
  test("collect and decode requested modules", async () => {
    const data = await run(
      SystemBridgeWebSocket.use((ws) => ws.getData(["battery", "memory"])),
    );

    expect(data.battery?.percentage).toBe(55);
    expect(data.memory?.virtual?.total).toBe(4);
  });

  test("report modules the backend has no data for, without waiting", async () => {
    const started = performance.now();

    const missing = await run(
      SystemBridgeWebSocket.use((ws) => ws.getData(["battery", "cpu"])).pipe(
        Effect.flatMap(() => Effect.fail("expected a DataMissingError")),
        Effect.catchTag("DataMissingError", (error) =>
          Effect.succeed(error.modules),
        ),
      ),
      { dataTimeout: "10 seconds" },
    );

    expect(missing).toEqual(["cpu"]);
    // The backend answers for cpu with null data; that's the answer, so the
    // data timeout must not be reached, however slow a loaded machine is
    expect(performance.now() - started).toBeLessThan(5000);
  });

  test("stream updates, skipping empty and invalid ones", async () => {
    const update = await run(
      SystemBridgeWebSocket.use((ws) =>
        Effect.gen(function* () {
          const first = yield* ws.updates.pipe(
            Stream.runHead,
            Effect.forkChild,
          );

          yield* Effect.yieldNow;

          yield* ws.registerDataListener(["battery"]);

          return yield* Fiber.join(first);
        }),
      ),
    );

    expect(update._tag).toBe("Some");
  });

  test("follow a sent notification, without the sender's own reply", async () => {
    const [id, events] = await run(
      SystemBridgeWebSocket.use((ws) =>
        Effect.gen(function* () {
          const collected = yield* ws.notificationEvents.pipe(
            Stream.take(2),
            Stream.runCollect,
            Effect.forkChild,
          );

          yield* Effect.yieldNow;

          const sent = yield* ws.sendNotification({
            title: "Title",
            message: "Message",
          });

          return [sent, yield* Fiber.join(collected)] as const;
        }),
      ),
    );

    expect(id).toBe(7);
    expect(events).toEqual([
      {
        id: 7,
        title: "Title",
        message: "Message",
        buttons: [{ id: "snooze", label: "Snooze" }],
      },
      { id: 7, reason: "dismissed" },
    ]);
  });

  test("wait past interim replies for the command result", async () => {
    const result = await run(
      SystemBridgeWebSocket.use((ws) => ws.executeCommand("build")),
    );

    expect(result.stdout).toBe("ok");
  });

  test("answer a service action with its broadcast result, and stream it", async () => {
    const [result, results] = await run(
      SystemBridgeWebSocket.use((ws) =>
        Effect.gen(function* () {
          const collected = yield* ws.serviceActionResults.pipe(
            Stream.take(1),
            Stream.runCollect,
            Effect.forkChild,
          );

          yield* Effect.yieldNow;

          const answer = yield* ws.serviceAction({
            provider: "dot",
            item: "backup",
            action: "start",
          });

          return [answer, yield* Fiber.join(collected)] as const;
        }),
      ),
    );

    expect(result.summary).toBe("Started");
    expect(results).toEqual([result]);
  });

  test("decode the command prefabs", async () => {
    const prefabs = await run(
      SystemBridgeWebSocket.use((ws) => ws.getCommandPrefabs),
    );

    expect(prefabs.map((prefab) => prefab.reason)).toEqual([
      "install loginctl to use Lock screen",
    ]);
  });

  test("treat a null file list as empty", async () => {
    const files = await run(
      SystemBridgeWebSocket.use((ws) => ws.getFiles({ base: "documents" })),
    );

    expect(files).toEqual([]);
  });

  test("send the Discord secret unwrapped and decode the setup", async () => {
    const setup = await run(
      SystemBridgeWebSocket.use((ws) =>
        ws.updateDiscordSetup({
          clientId: "123456789012345678",
          clientSecret: Redacted.make("shh"),
        }),
      ),
    );

    expect(setup.configured).toBe(true);
    expect(setup.clientId).toBe("123456789012345678");
  });

  test("decode a validation result", async () => {
    const valid = await run(
      SystemBridgeWebSocket.use((ws) => ws.validateDirectory("/tmp")),
    );

    expect(valid).toBe(true);
  });

  test("decode one file's details", async () => {
    const file = await run(
      SystemBridgeWebSocket.use((ws) => ws.getFile("/tmp/notes.txt")),
    );

    expect(file.modified).toBe(1700000000000);
    expect(file.mime_type).toBe("text/plain; charset=utf-8");
  });

  test.each([
    ["a bad key", "wrong", "AuthenticationError"],
    ["an error reply", token, "BadRequestError"],
  ] as const)("map %s", async (_, used, tag) => {
    const error = await run(
      SystemBridgeWebSocket.use((ws) => ws.mediaControl("PLAY")).pipe(
        Effect.flip,
      ),
      { token: used },
    );

    expect(error._tag).toBe(tag);
  });

  test("time out when no reply comes", async () => {
    const error = await run(
      SystemBridgeWebSocket.use((ws) => ws.getSettings).pipe(Effect.flip),
    );

    expect(error._tag).toBe("RequestTimeoutError");
  });

  test("fail waiting requests when the socket closes", async () => {
    const error = await run(
      SystemBridgeWebSocket.use((ws) =>
        Effect.gen(function* () {
          const waiting = yield* ws.getSettings.pipe(
            Effect.flip,
            Effect.forkChild,
          );

          yield* Effect.yieldNow;

          yield* ws.exitBackend;

          return yield* Fiber.join(waiting);
        }),
      ),
    );

    expect(error._tag).toBe("ConnectionError");
  });
});
