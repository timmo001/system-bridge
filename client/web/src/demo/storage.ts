import { Effect, Layer } from "effect";
import { KeyValueStore } from "effect/persistence";

import { storagePrefix } from "./words";

/**
 * The tab's `sessionStorage` under the demo's own keys, so it never touches a
 * real System Bridge's settings on the same origin, or memory when storage is
 * blocked, where even reading `sessionStorage` throws.
 */
export const demoStorage: Layer.Layer<KeyValueStore.KeyValueStore> =
  Layer.suspend(() => {
    try {
      const backing = globalThis.sessionStorage;

      backing.setItem(`${storagePrefix}probe`, "1");
      backing.removeItem(`${storagePrefix}probe`);

      return Layer.effect(
        KeyValueStore.KeyValueStore,
        Effect.map(KeyValueStore.KeyValueStore, (store) =>
          KeyValueStore.prefix(store, storagePrefix),
        ),
      ).pipe(Layer.provide(KeyValueStore.layerStorage(() => backing)));
    } catch {
      return KeyValueStore.layerMemory;
    }
  });
