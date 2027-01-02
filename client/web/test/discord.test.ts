import { expect, mock, test } from "bun:test";

import {
  BadRequestError,
  SystemBridgeWebSocket,
  type WebSocketError,
} from "@timmo001/effect-system-bridge";
import { Deferred, Effect, Layer } from "effect";
import { AsyncResult, AtomRegistry } from "effect/reactivity";

// What the atoms need from a page to load
void mock.module("../src/lib/update", () => ({ update: {} }));

const location = new URL("http://workstation.example.test:9170/");

const localStorage = { getItem: () => null };

Object.assign(globalThis, { localStorage, location, window: { location } });

const {
  actionResult,
  connection,
  ConnectionState,
  discordControl,
  discordResults,
} = await import("../src/lib/atoms");

test("a slow refusal still shows after another Discord control is used", async () => {
  const refusal = Deferred.makeUnsafe<never, WebSocketError>();

  const socket = SystemBridgeWebSocket.pipe(
    Effect.provide(
      Layer.mock(SystemBridgeWebSocket, {
        discordControl: ({ action }) =>
          action === "SET_OUTPUT_DEVICE"
            ? Deferred.await(refusal)
            : Effect.void,
      }),
    ),
    Effect.runSync,
  );

  const registry = AtomRegistry.make({
    initialValues: [
      [
        connection,
        AsyncResult.success(ConnectionState.Connected({ socket })),
        { skipInitialRun: true },
      ],
    ],
  });

  const results = discordResults("output\nmute");

  registry.mount(results);

  const shown = (key: string) => {
    const result = registry.get(results).get(key);

    return result && actionResult(result, "");
  };

  registry.set(discordControl("output"), {
    action: "SET_OUTPUT_DEVICE",
    device_id: "speakers",
  });
  registry.set(discordControl("mute"), { action: "TOGGLE_MUTE" });
  await Bun.sleep(1);

  expect(shown("mute")?.success).toBe(true);
  expect(shown("output")).toBeNull();

  Deferred.doneUnsafe(
    refusal,
    Effect.fail(new BadRequestError({ message: "device not found" })),
  );
  await Bun.sleep(1);

  expect(shown("output")).toEqual({
    success: false,
    message: "Device not found",
  });
});
