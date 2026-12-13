import {
  assert,
  choice,
  host,
  knownBug,
  test,
  type Choice,
} from "@anomaly/tear/mbt";
import {
  Effect,
  Layer,
  ManagedRuntime,
  Option,
  Redacted,
  Schema,
} from "effect";
import * as Socket from "effect/socket/Socket";
import { SystemBridgeWebSocket, type ConnectionError } from "../src/index.js";
import battery from "./fixtures/battery.json" with { type: "json" };

// tear plays the backend: it answers the connector's requests in any order,
// pushes module data and drops the connection, while the real
// SystemBridgeWebSocket runs on a fake socket and a virtual clock

/** A request the connector sent, as the backend read it. */
interface Request {
  readonly event: string;
  readonly id: string;
  readonly path: string | null;
  answered: boolean;
}

/** A message the backend sends the connector. */
interface BackendMessage {
  readonly id: string;
  readonly type: string;
  readonly module?: string;
  readonly data?: Schema.Json;
}

/** One call made through the connector, and how it ended. */
interface Call {
  readonly kind: "file" | "data";
  readonly path?: string;
  outcome: string;
  result?: string;
}

const RequestFrame = Schema.fromJsonString(
  Schema.Struct({
    id: Schema.String,
    event: Schema.String,
    data: Schema.Struct({ path: Schema.optionalKey(Schema.String) }),
  }),
);

// The auth frame has no id or event, so only requests decode
const readRequest = Schema.decodeUnknownOption(RequestFrame);

type Listener = (event: Socket.WebSocketEvent) => void;

type EventName = "open" | "message" | "error" | "close";

/** The connector's end of the socket, with the backend on the other end. */
class BackendSocket implements Socket.WebSocketLike {
  readyState = 1;

  readonly requests: Array<Request> = [];

  private readonly listeners = new Map<EventName, Map<Listener, boolean>>();

  addEventListener(
    type: EventName,
    listener: Listener,
    options?: { readonly once?: boolean },
  ): void {
    const listeners = this.listeners.get(type) ?? new Map<Listener, boolean>();

    listeners.set(listener, options?.once === true);

    this.listeners.set(type, listeners);
  }

  removeEventListener(type: EventName, listener: Listener): void {
    this.listeners.get(type)?.delete(listener);
  }

  send(data: string | Uint8Array<ArrayBuffer>): void {
    // A closed browser socket drops what's sent, without throwing
    if (this.readyState !== 1) return;

    Option.map(readRequest(String(data)), (frame) => {
      this.requests.push({
        event: frame.event,
        id: frame.id,
        path: frame.data.path ?? null,
        answered: false,
      });
    });
  }

  close(code = 1000): void {
    if (this.readyState === 3) return;

    this.readyState = 3;

    this.emit("close", { code });
  }

  /** Sends the connector a message from the backend. */
  deliver(message: BackendMessage): void {
    if (this.readyState !== 1) return;

    this.emit("message", { data: JSON.stringify(message) });
  }

  /** Drops the connection, as a backend that stops or a network that fails would. */
  drop(): void {
    this.close(1006);
  }

  private emit(type: EventName, event: Socket.WebSocketEvent): void {
    const listeners = this.listeners.get(type);

    if (listeners === undefined) return;

    // As EventTarget does, a listener added while dispatching waits for the
    // next event
    for (const [listener, once] of Array.from(listeners)) {
      if (once) listeners.delete(listener);

      listener(event);
    }
  }
}

/** The real connector on a backend socket, and the calls made through it. */
class Bridge {
  readonly calls: Array<Call> = [];

  private constructor(
    readonly socket: BackendSocket,
    readonly runtime: ManagedRuntime.ManagedRuntime<
      SystemBridgeWebSocket,
      ConnectionError
    >,
    readonly ws: SystemBridgeWebSocket["Service"],
  ) {}

  static async open(): Promise<Bridge> {
    const socket = new BackendSocket();

    const runtime = ManagedRuntime.make(
      SystemBridgeWebSocket.layer({
        host: "bridge.test",
        port: 9170,
        token: Redacted.make("test-token"),
      }).pipe(
        Layer.provide(Layer.succeed(Socket.WebSocketConstructor)(() => socket)),
      ),
    );

    const ws = await runtime.runPromise(
      SystemBridgeWebSocket.use((service) => Effect.succeed(service)),
    );

    return new Bridge(socket, runtime, ws);
  }

  /** Starts a call without waiting for it, and records how it ends. */
  start(
    call: Call,
    effect: Effect.Effect<string, { readonly _tag: string }>,
  ): void {
    this.calls.push(call);

    // Closing the layer interrupts calls still waiting
    void Effect.runPromiseExit(
      effect.pipe(
        Effect.match({
          onFailure: (error) => {
            call.outcome = error._tag;
          },
          onSuccess: (result) => {
            call.outcome = "ok";
            call.result = result;
          },
        }),
        Effect.onInterrupt(() =>
          Effect.sync(() => {
            call.outcome = "interrupted";
          }),
        ),
      ),
    );
  }

  /** Answers a request the way the backend does. */
  answer(request: Request): void {
    request.answered = true;

    if (request.event === "GET_DATA") {
      // The module data follows separately, as a push
      this.socket.deliver({ id: request.id, type: "DATA_GET" });

      return;
    }

    const path = request.path ?? "";

    this.socket.deliver({
      id: request.id,
      type: "FILE",
      data: {
        name: path,
        path,
        size: 1,
        modified: 1700000000000,
        extension: "txt",
        mime_type: "text/plain",
      },
    });
  }
}

type Act =
  | { readonly op: "getFile"; readonly path: string }
  | { readonly op: "getData" }
  | { readonly op: "answer"; readonly request: number }
  | { readonly op: "push" }
  | { readonly op: "drop" };

interface Snapshot {
  readonly dropped: boolean;
  readonly requests: ReadonlyArray<{
    readonly event: string;
    readonly path: string | null;
    readonly answered: boolean;
  }>;
  readonly calls: ReadonlyArray<Call>;
}

const bridge = host<Bridge, Act, null, Snapshot>({
  clock: "virtual",
  open: () => Bridge.open(),
  act(app, action) {
    switch (action.op) {
      case "getFile":
        app.start(
          { kind: "file", path: action.path, outcome: "waiting" },
          app.ws.getFile(action.path).pipe(Effect.map((file) => file.path)),
        );
        break;

      case "getData":
        app.start(
          { kind: "data", outcome: "waiting" },
          app.ws
            .getData(["battery"])
            .pipe(Effect.map((data) => String(data.battery?.percentage))),
        );
        break;

      case "answer": {
        const request = app.socket.requests[action.request];

        if (request !== undefined) app.answer(request);
        break;
      }

      case "push":
        app.socket.deliver({
          id: "system",
          type: "DATA_UPDATE",
          module: "battery",
          data: battery,
        });
        break;

      case "drop":
        app.socket.drop();
        break;
    }

    return null;
  },
  observe: (app) => ({
    dropped: app.socket.readyState === 3,
    requests: app.socket.requests.map(({ event, path, answered }) => ({
      event,
      path,
      answered,
    })),
    calls: app.calls.map((call) => ({ ...call })),
  }),
  close: (app) => app.runtime.dispose(),
});

export default test<Act, undefined, { bridge: typeof bridge }>({
  id: "connector-websocket",
  description:
    "Replies reach the call that asked, and nothing waits once the socket drops",
  maxSteps: 10,
  concurrency: 2,
  hosts: { bridge },
  choices(w): Array<Choice<Act>> {
    const { dropped, requests } = w.snapshots.bridge;

    const answers = dropped
      ? []
      : requests.flatMap((request, index) =>
          request.answered
            ? []
            : [choice<Act>({ op: "answer", request: index }, 2)],
        );

    return [
      choice<Act>({ op: "getFile", path: "a" }),
      choice<Act>({ op: "getFile", path: "b" }),
      choice<Act>({ op: "getData" }),
      ...answers,
      choice<Act>({ op: "push" }),
      ...(dropped ? [] : [choice<Act>({ op: "drop" })]),
    ];
  },
  act(w, action) {
    w.hosts.bridge.send(action);
  },
  check(w) {
    const { dropped, requests, calls } = w.snapshots.bridge;

    for (const call of calls) {
      if (call.kind === "file" && call.outcome === "ok") {
        assert(
          call.result === call.path,
          "reply-goes-to-caller",
          `a call for ${call.path} got the reply for ${call.result}`,
        );
      }
    }

    if (!dropped) {
      const answered = requests.filter(
        (request) => request.event === "GET_FILE" && request.answered,
      ).length;

      const finished = calls.filter(
        (call) => call.kind === "file" && call.outcome === "ok",
      ).length;

      assert(
        finished === answered,
        "answered-calls-finish",
        `${answered} file requests were answered, but ${finished} calls finished`,
      );
    }

    if (dropped) {
      const waiting = calls.filter((call) => call.outcome === "waiting");

      // collectModules waits out dataTimeout instead of watching for the
      // socket to close, so getData ends with DataMissingError, not
      // ConnectionError, once its acknowledgement has arrived
      if (waiting.length > 0 && waiting.every((call) => call.kind === "data")) {
        knownBug("get-data-waits-after-drop");
      }

      assert(
        waiting.length === 0,
        "nothing-waits-after-drop",
        `${waiting.length} call(s) still waiting after the socket dropped: ${waiting
          .map((call) => call.kind)
          .join(", ")}`,
      );
    }
  },
});
