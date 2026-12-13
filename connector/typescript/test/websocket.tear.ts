import {
  assert,
  choice,
  host,
  test,
  type Choice,
  type HostCtx,
} from "@anomaly/tear/mbt";
import {
  Clock,
  Effect,
  Layer,
  ManagedRuntime,
  Option,
  Redacted,
  Schema,
  Stream,
} from "effect";
import * as Socket from "effect/socket/Socket";
import { SystemBridgeWebSocket, type ConnectionError } from "../src/index.js";
import battery from "./fixtures/battery.json" with { type: "json" };

// tear plays the backend: it answers the connector's requests in any order,
// pushes module data, lets time pass and drops the connection, while the
// real SystemBridgeWebSocket runs on a fake socket and a virtual clock

/** The connector's default request timeout, in milliseconds. */
const requestTimeoutMs = 8000;

/** The connector's default wait for module data after GET_DATA's reply. */
const dataTimeoutMs = 10000;

/** A request the connector sent, as the backend read it. */
interface Request {
  readonly event: string;
  readonly id: string;
  readonly path: string | null;
  /** False when the socket had already closed, so the backend never saw it. */
  readonly delivered: boolean;
  answeredAt: number | null;
  /** How many messages the backend had sent once it answered, to order it against a rejection. */
  answeredAfter: number | null;
}

/** A message the backend sends the connector. */
interface BackendMessage {
  readonly id: string;
  readonly type: string;
  readonly subtype?: string;
  readonly message?: string;
  readonly module?: string;
  readonly data?: Schema.Json;
}

/** One call made through the connector, and how it ended. */
interface Call {
  readonly kind: "file" | "data" | "listen";
  readonly path: string | null;
  /** Its request's index in the backend's list. */
  readonly request: number;
  readonly startedAt: number;
  /** Whether module data was pushed while it waited. */
  pushedWhileWaiting: boolean;
  /** Whether the key was rejected while it waited, or before it started. */
  rejected: boolean;
  outcome: string;
  result: string | null;
  endedAt: number | null;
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

  /** How many messages the backend has sent. */
  sent = 0;

  /** How the socket closed, once it has. */
  closedBy: "drop" | "reject" | null = null;

  /** How many messages the backend had sent when it rejected the key. */
  rejectedAfter: number | null = null;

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
    // A closed browser socket drops what's sent, without throwing, but the
    // request is still listed so calls and requests pair up by index
    Option.map(readRequest(String(data)), (frame) => {
      this.requests.push({
        event: frame.event,
        id: frame.id,
        path: frame.data.path ?? null,
        delivered: this.readyState === 1,
        answeredAt: null,
        answeredAfter: null,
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

    this.sent += 1;

    this.emit("message", { data: JSON.stringify(message) });
  }

  /** Drops the connection, as a backend that stops or a network that fails would. */
  drop(): void {
    if (this.readyState !== 1) return;

    this.closedBy = "drop";

    this.close(1006);
  }

  /** Rejects the key as the backend does: a BAD_KEY error, then a close. */
  reject(): void {
    if (this.readyState !== 1) return;

    this.deliver({
      id: "",
      type: "ERROR",
      subtype: "BAD_KEY",
      message: "Invalid key",
    });

    this.rejectedAfter = this.sent;

    this.closedBy = "reject";

    this.close(1000);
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

/** The trial's virtual now, in milliseconds. */
const now = (ctx: HostCtx): number => ctx.clock?.nowMs() ?? 0;

/** The real connector on a backend socket, and the calls made through it. */
class Bridge {
  readonly calls: Array<Call> = [];

  /** Module data pushes the backend delivered while connected. */
  pushes = 0;

  /** Module data updates the connector's `updates` stream handed out. */
  updates = 0;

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

    const bridge = new Bridge(socket, runtime, ws);

    // One subscriber for the whole trial, as a client page has
    runtime.runFork(
      Stream.runForEach(ws.updates, () =>
        Effect.sync(() => {
          bridge.updates += 1;
        }),
      ),
    );

    return bridge;
  }

  /** Starts a call without waiting for it, and records how it ends. */
  start(
    kind: Call["kind"],
    path: string | null,
    startedAt: number,
    effect: Effect.Effect<string, { readonly _tag: string }>,
  ): void {
    const call: Call = {
      kind,
      path,
      // Each call sends exactly one request, synchronously, as it starts
      request: this.socket.requests.length,
      startedAt,
      pushedWhileWaiting: false,
      rejected: this.socket.closedBy === "reject",
      outcome: "waiting",
      result: null,
      endedAt: null,
    };

    this.calls.push(call);

    const end = (outcome: string, result: string | null) =>
      Clock.currentTimeMillis.pipe(
        Effect.map((endedAt) => {
          call.outcome = outcome;
          call.result = result;
          call.endedAt = endedAt;
        }),
      );

    // Closing the layer interrupts calls still waiting
    void Effect.runPromiseExit(
      effect.pipe(
        Effect.matchEffect({
          onFailure: (error) => end(error._tag, null),
          onSuccess: (result) => end("ok", result),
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
  answer(request: Request, answeredAt: number): void {
    request.answeredAt = answeredAt;

    if (request.event === "GET_DATA") {
      // The module data follows separately, as a push
      this.socket.deliver({ id: request.id, type: "DATA_GET" });

      request.answeredAfter = this.socket.sent;

      return;
    }

    if (request.event === "REGISTER_DATA_LISTENER") {
      this.answerListener(request);

      request.answeredAfter = this.socket.sent;

      return;
    }

    const path = request.path ?? "";

    this.deliverFile(request, path);

    request.answeredAfter = this.socket.sent;
  }

  /** The backend accepts one listener per client and answers a second with an error. */
  private answerListener(request: Request): void {
    const registered = this.socket.requests.some(
      (other) =>
        other !== request &&
        other.event === "REGISTER_DATA_LISTENER" &&
        other.answeredAt !== null,
    );

    this.socket.deliver(
      registered
        ? {
            id: request.id,
            type: "ERROR",
            subtype: "LISTENER_ALREADY_REGISTERED",
            message: "Listener already registered",
          }
        : { id: request.id, type: "DATA_LISTENER_REGISTERED" },
    );
  }

  /** Rejects the key, marking every call still waiting. */
  reject(): void {
    if (this.socket.readyState !== 1) return;

    for (const call of this.calls) {
      if (call.outcome === "waiting") call.rejected = true;
    }

    this.socket.reject();
  }

  private deliverFile(request: Request, path: string): void {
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

  /** Pushes battery data, as the backend does for every client. */
  push(): void {
    if (this.socket.readyState !== 1) return;

    for (const call of this.calls) {
      if (call.kind === "data" && call.outcome === "waiting") {
        call.pushedWhileWaiting = true;
      }
    }

    this.pushes += 1;

    this.socket.deliver({
      id: "system",
      type: "DATA_UPDATE",
      module: "battery",
      data: battery,
    });
  }
}

type Act =
  | { readonly op: "getFile"; readonly path: string }
  | { readonly op: "getData" }
  | { readonly op: "listen" }
  | { readonly op: "answer"; readonly request: number }
  | { readonly op: "push" }
  | { readonly op: "wait"; readonly ms: number }
  | { readonly op: "drop" }
  | { readonly op: "reject" };

interface Snapshot {
  readonly now: number;
  readonly dropped: boolean;
  readonly closedBy: "drop" | "reject" | null;
  readonly rejectedAfter: number | null;
  readonly pushes: number;
  readonly updates: number;
  readonly requests: ReadonlyArray<Request>;
  readonly calls: ReadonlyArray<Call>;
}

const bridge = host<Bridge, Act, null, Snapshot>({
  clock: "virtual",
  open: () => Bridge.open(),
  async act(app, action, ctx) {
    switch (action.op) {
      case "getFile":
        app.start(
          "file",
          action.path,
          now(ctx),
          app.ws.getFile(action.path).pipe(Effect.map((file) => file.path)),
        );
        break;

      case "getData":
        app.start(
          "data",
          null,
          now(ctx),
          app.ws
            .getData(["battery"])
            .pipe(Effect.map((data) => String(data.battery?.percentage))),
        );
        break;

      case "listen":
        app.start(
          "listen",
          null,
          now(ctx),
          app.ws
            .registerDataListener(["battery"])
            .pipe(Effect.as("registered")),
        );
        break;

      case "answer": {
        const request = app.socket.requests[action.request];

        if (request !== undefined) app.answer(request, now(ctx));
        break;
      }

      case "push":
        app.push();
        break;

      case "drop":
        app.socket.drop();
        break;

      case "reject":
        app.reject();
        break;

      // The host moves the clock, so a wait can share a step with an answer
      // and a timeout can race a reply
      case "wait":
        await ctx.clock?.advanceMs(action.ms);
        break;
    }

    return null;
  },
  observe: (app, ctx) => ({
    now: now(ctx),
    dropped: app.socket.readyState === 3,
    closedBy: app.socket.closedBy,
    rejectedAfter: app.socket.rejectedAfter,
    pushes: app.pushes,
    updates: app.updates,
    requests: app.socket.requests.map((request) => ({ ...request })),
    calls: app.calls.map((call) => ({ ...call })),
  }),
  close: (app) => app.runtime.dispose(),
});

/** The request each kind of call sends. */
const requestEvents = {
  file: "GET_FILE",
  data: "GET_DATA",
  listen: "REGISTER_DATA_LISTENER",
} as const satisfies Record<Call["kind"], string>;

/** Checks how one call ended against what the connector promises. */
const checkOutcome = (
  call: Call,
  request: Request | undefined,
  snapshot: Snapshot,
): void => {
  const elapsed = (call.endedAt ?? snapshot.now) - call.startedAt;

  const answeredAt = request?.answeredAt ?? null;

  // A reply that arrives after the call ended can't have settled it
  const answeredInTime =
    answeredAt !== null &&
    (call.endedAt === null || answeredAt <= call.endedAt);

  switch (call.outcome) {
    case "ok":
      assert(
        call.kind === "file" ? call.result === call.path : true,
        "reply-goes-to-caller",
        `a call for ${call.path} got the reply for ${call.result}`,
      );

      assert(
        answeredInTime && (call.kind !== "data" || call.pushedWhileWaiting),
        "ok-only-when-answered",
        `a ${call.kind} call succeeded without its reply${call.kind === "data" ? " and data" : ""}`,
      );

      // Only a reply the backend sent before rejecting the key may count
      assert(
        !call.rejected ||
          (request?.answeredAfter ?? Infinity) <
            (snapshot.rejectedAfter ?? -Infinity),
        "rejected-key-is-auth-error",
        `a ${call.kind} call succeeded after the key was rejected`,
      );
      break;

    case "AuthenticationError":
      assert(
        snapshot.closedBy === "reject" && call.rejected,
        "auth-error-only-after-reject",
        `a ${call.kind} call failed with AuthenticationError, key rejected: ${snapshot.closedBy === "reject"}, while it waited: ${call.rejected}`,
      );
      break;

    case "RequestTimeoutError":
      assert(
        elapsed >= requestTimeoutMs && !answeredInTime,
        "timeout-only-after-timeout",
        `a ${call.kind} call timed out after ${elapsed} ms, answered: ${answeredInTime}`,
      );
      break;

    case "DataMissingError":
      assert(
        call.kind === "data" &&
          answeredInTime &&
          !call.pushedWhileWaiting &&
          (call.endedAt ?? 0) - (answeredAt ?? 0) >= dataTimeoutMs,
        "data-missing-only-when-missing",
        `a data call reported missing data ${elapsed} ms in, pushed while waiting: ${call.pushedWhileWaiting}`,
      );
      break;

    case "ConnectionError":
      assert(
        snapshot.closedBy === "drop",
        "connection-error-only-after-drop",
        `a ${call.kind} call failed with ConnectionError, socket closed by: ${snapshot.closedBy}`,
      );

      assert(
        !call.rejected,
        "rejected-key-is-auth-error",
        `a ${call.kind} call failed with ConnectionError after the key was rejected`,
      );
      break;

    case "waiting": {
      assert(
        !snapshot.dropped,
        "nothing-waits-after-drop",
        `a ${call.kind} call is still waiting after the socket dropped`,
      );

      // The worst case for data is a reply just before the request timeout,
      // then the whole data timeout
      const limit =
        call.kind === "data"
          ? requestTimeoutMs + dataTimeoutMs
          : requestTimeoutMs;

      assert(
        elapsed < limit,
        "calls-end-in-time",
        `a ${call.kind} call is still waiting after ${elapsed} ms`,
      );
      break;
    }

    default:
      assert(
        false,
        "known-outcome",
        `a ${call.kind} call ended with ${call.outcome}`,
      );
  }
};

export default test<Act, undefined, { bridge: typeof bridge }>({
  id: "connector-websocket",
  description:
    "Every call ends the way the connector promises: with its own reply, a timeout, missing data or a closed connection",
  maxSteps: 12,
  concurrency: 2,
  hosts: { bridge },
  choices(w): Array<Choice<Act>> {
    const { dropped, requests } = w.snapshots.bridge;

    const answers = dropped
      ? []
      : requests.flatMap((request, index) =>
          request.delivered && request.answeredAt === null
            ? [choice<Act>({ op: "answer", request: index }, 2)]
            : [],
        );

    return [
      choice<Act>({ op: "getFile", path: "a" }),
      choice<Act>({ op: "getFile", path: "b" }),
      choice<Act>({ op: "getData" }),
      choice<Act>({ op: "listen" }),
      ...answers,
      choice<Act>({ op: "push" }),
      choice<Act>({ op: "wait", ms: 3000 }),
      choice<Act>({ op: "wait", ms: 9000 }),
      ...(dropped
        ? []
        : [choice<Act>({ op: "drop" }), choice<Act>({ op: "reject" })]),
    ];
  },
  act(w, action) {
    w.hosts.bridge.send(action);
  },
  check(w) {
    const snapshot = w.snapshots.bridge;

    for (const call of snapshot.calls) {
      const request = snapshot.requests[call.request];

      assert(
        request?.event === requestEvents[call.kind],
        "call-matches-request",
        `a ${call.kind} call paired with a ${request?.event ?? "missing"} request`,
      );

      checkOutcome(call, request, snapshot);
    }

    assert(
      snapshot.updates === snapshot.pushes,
      "every-push-reaches-updates",
      `${snapshot.pushes} pushes were delivered, but updates handed out ${snapshot.updates}`,
    );
  },
});
