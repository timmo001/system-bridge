import { Layer, Schema } from "effect";
import { KeyValueStore } from "effect/persistence";
import { Atom } from "effect/reactivity";

/** `localStorage`, or memory when it's blocked, where even reading it throws. */
const localStore = Layer.suspend(() => {
  try {
    const backing = globalThis.localStorage;

    return KeyValueStore.layerStorage(() => backing);
  } catch {
    return KeyValueStore.layerMemory;
  }
});

const storage = Atom.runtime(localStore);

export const HistoryRange = Schema.Literals(["1h", "6h", "24h"]);

export type HistoryRange = typeof HistoryRange.Type;

/** How far back the graphs show, shared by every graph. */
export const historyRange = Atom.kvs({
  runtime: storage,
  key: "system-bridge-history-range",
  schema: HistoryRange,
  defaultValue: (): HistoryRange => "1h",
}).pipe(Atom.keepAlive);

/** The media player picked on the Media page, or null for the backend's pick. */
export const mediaPlayer = Atom.kvs({
  runtime: storage,
  key: "system-bridge-media-player",
  schema: Schema.NullOr(Schema.String),
  defaultValue: (): string | null => null,
}).pipe(Atom.keepAlive);
