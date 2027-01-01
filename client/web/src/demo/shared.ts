/**
 * The made-up computer on a docs landing page's stage, where several frames
 * show the same one. Each frame has its own copy, started at the stage's start
 * and given the same changes at the same times, so they all agree.
 */
import { Option, Schema } from "effect";

import { startComputer, type Computer } from "./computer";
import type { Payload } from "./held";
import { held } from "./socket";

/** A change as one frame passes it to another. */
export const SharedChange = Schema.Struct({
  event: Schema.Literals(held),
  request: Schema.Json,
});

export type SharedChange = typeof SharedChange.Type;

const decodeChange = Schema.decodeUnknownOption(SharedChange);

type Changed = NonNullable<ReturnType<Computer["change"]>>;

interface Listener {
  /** The figures moved on. */
  readonly read: () => void;
  /** A change came from the stage. */
  readonly changed: (change: Changed) => void;
}

/** How often the figures move. */
const EVERY = 2500;

/** The most readings made up at once, an hour of them, for a late frame. */
const MOST = 1440;

export const shareComputer = ({
  start,
  tell,
  still = () => false,
  now = Date.now,
  every = EVERY,
}: {
  /** When the stage began, in milliseconds. */
  readonly start: number;
  /** Passes a change made here to the stage. */
  readonly tell: (change: SharedChange, at: number) => void;
  /** Whether nothing may move by itself, for people who ask for less motion. */
  readonly still?: () => boolean;
  readonly now?: () => number;
  readonly every?: number;
}) => {
  const computer = startComputer(start);

  computer.change("MEDIA_CONTROL", { action: "PAUSE" }, start);

  const listeners = new Set<Listener>();
  let timer: ReturnType<typeof setTimeout> | undefined;
  let moving = false;
  let moments = 0;

  /** Takes the readings due, each at a moment every frame shares. */
  const read = () => {
    if (!moving || still()) return;

    const due = Math.floor((now() - start) / every);

    if (due <= moments) return;

    for (
      let moment = Math.max(moments + 1, due - MOST + 1);
      moment <= due;
      moment++
    ) {
      computer.tick(start + moment * every);
    }

    moments = due;

    for (const listener of listeners) listener.read();
  };

  const schedule = () => {
    if (!moving || timer !== undefined || listeners.size === 0) return;

    timer = setTimeout(
      () => {
        timer = undefined;
        read();
        schedule();
      },
      every - ((now() - start) % every),
    );
  };

  /** Nothing moves until the first change, whichever frame it's made in. */
  const make = ({ event, request }: SharedChange, at: number) => {
    const change = computer.change(event, request, at);

    if (change !== undefined) {
      moving = true;
      read();
      schedule();
    }

    return change;
  };

  return {
    computer,

    /** Makes a change asked for here, and tells the stage. */
    change: (change: SharedChange): Changed | undefined => {
      const at = now();
      const made = make(change, at);

      if (made !== undefined) tell(change, at);

      return made;
    },

    /**
     * Makes a change from the stage at its own time, which never goes back.
     * Answers the change, or `undefined` for one the demo doesn't make.
     */
    apply: (data: Payload, at: number): SharedChange | undefined => {
      const change = Option.getOrUndefined(decodeChange(data));

      if (change === undefined || !Number.isFinite(at) || at < start) {
        return undefined;
      }

      const made = make(change, at);

      if (made === undefined) return undefined;

      for (const listener of listeners) listener.changed(made);

      return change;
    },

    /** Hears what moves and changes until the returned function is called. */
    listen: (listener: Listener) => {
      listeners.add(listener);
      read();
      schedule();

      return () => {
        listeners.delete(listener);

        if (listeners.size > 0) return;

        clearTimeout(timer);
        timer = undefined;
      };
    },
  };
};

export type Shared = ReturnType<typeof shareComputer>;
