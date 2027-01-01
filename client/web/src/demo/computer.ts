/** The made-up computer while the page is open: what it reads now and before. */
import {
  ModuleName,
  type HistoryRequest,
} from "@timmo001/effect-system-bridge";
import { Equal, Struct } from "effect";

import { demoData } from "./data";
import { changes, type Change, type Payload } from "./held";
import {
  emptyHistory,
  modulesAt,
  record,
  type History,
  type Samples,
  type Series,
} from "./live";

/** `history` with only the readings `keep` passes. */
const filterHistory = (
  history: History,
  keep: (module: ModuleName, time: number) => boolean,
): History => {
  const samples = (module: ModuleName, list: Samples) =>
    list.filter((sample) => keep(module, sample.time));

  // A series with nothing left is left out, as the backend does
  const series = (module: ModuleName, list: Series[]) =>
    list.flatMap((entry) => {
      const kept = samples(module, entry.samples);

      return kept.length > 0 ? [{ id: entry.id, samples: kept }] : [];
    });

  return {
    cpu: samples("cpu", history.cpu),
    cpu_temperature: samples("cpu", history.cpu_temperature),
    cpu_frequency: samples("cpu", history.cpu_frequency),
    cpu_power: samples("cpu", history.cpu_power),
    load_average: samples("cpu", history.load_average),
    memory: samples("memory", history.memory),
    swap: samples("memory", history.swap),
    battery: samples("battery", history.battery),
    system_power: samples("system", history.system_power),
    network_receive: samples("networks", history.network_receive),
    network_send: samples("networks", history.network_send),
    disk_read: samples("disks", history.disk_read),
    disk_write: samples("disks", history.disk_write),
    disk_temperatures: series("disks", history.disk_temperatures),
    gpus: history.gpus.flatMap((gpu) => {
      const kept = {
        id: gpu.id,
        core_load: samples("gpus", gpu.core_load),
        memory_load: samples("gpus", gpu.memory_load),
        temperature: samples("gpus", gpu.temperature),
        power: samples("gpus", gpu.power),
      };

      return [
        kept.core_load,
        kept.memory_load,
        kept.temperature,
        kept.power,
      ].some((list) => list.length > 0)
        ? [kept]
        : [];
    }),
    temperatures: series("sensors", history.temperatures),
    fans: series("sensors", history.fans),
  };
};

/** A change asked for, and when it was made. */
interface Made {
  readonly event: keyof typeof changes;
  readonly request: Payload;
  readonly time: number;
}

export const startComputer = (
  openedAt: number = Date.now(),
  now: () => number = Date.now,
) => {
  const data = demoData(openedAt);
  const { span, every } = data.history;

  // Held changes replace these and never write to what they started as
  let base = data.modules;
  let settings = data.settings;
  const muted = new Map<string, number>();

  const at = (time: number) =>
    modulesAt(base, openedAt, (time - openedAt) / 1000);

  let history = emptyHistory();

  for (let time = openedAt - span; time <= openedAt; time += every) {
    record(history, at(time), time);
  }

  let modules = at(openedAt);
  let newest = openedAt;

  /** The time each changed module was last shown as of. */
  const changedAt = new Map<ModuleName, number>();

  /** The changes made with a time of their own, oldest first. */
  const timed: Made[] = [];

  const run = ({ event, request, time }: Made) => {
    const change = changes[event](
      {
        base,
        shown: at(time),
        start: data.modules,
        settings,
        time,
        elapsed: (time - openedAt) / 1000,
        muted,
      },
      request,
    );

    if (change !== undefined) {
      base = { ...base, ...change.modules };
      settings = change.settings ?? settings;
    }

    return change;
  };

  /**
   * Makes every timed change again from the start, as `entry` came after ones
   * made later. Answers as `entry` does, with all that may differ now.
   */
  const rerun = (entry: Made): Change | undefined => {
    base = data.modules;
    settings = data.settings;
    muted.clear();

    const ran = timed.map((each) => ({ each, change: run(each) }));
    const change = ran.find(({ each }) => each === entry)?.change;

    return (
      change && {
        ...change,
        modules: ran.reduce<Change["modules"]>(
          (all, one) => Object.assign(all, one.change?.modules),
          {},
        ),
        ...(settings !== data.settings && { settings }),
      }
    );
  };

  return {
    data,

    /** The modules as of the latest tick or change. */
    modules: () => modules,

    settings: () => settings,

    /**
     * Makes a held change, naming the modules it changed, or `undefined` when
     * it's one the demo doesn't make. With the time it was `made`, computers
     * given the same changes end up the same, whatever order they arrive in,
     * and one that's given again does nothing.
     */
    change: (event: keyof typeof changes, request: Payload, made?: number) => {
      const time = made ?? Math.max(now(), newest);
      const entry: Made = { event, request, time };
      const later = timed.findIndex((other) => other.time > time);

      if (
        made !== undefined &&
        timed.some(
          (other) =>
            other.time === time &&
            other.event === event &&
            Equal.equals(other.request, request),
        )
      ) {
        return undefined;
      }

      let change: Change | undefined;

      if (made === undefined || later === -1) {
        change = run(entry);

        if (made !== undefined && change !== undefined) timed.push(entry);
      } else {
        timed.splice(later, 0, entry);
        change = rerun(entry);

        if (change === undefined) timed.splice(later, 1);
      }

      if (change === undefined) return undefined;

      const { modules: changed } = change;

      // One that came late is shown as of the latest, so nothing goes back
      const latest = Math.max(time, newest, timed.at(-1)?.time ?? time);
      const current = at(latest);

      // Only what changed, so the rest still matches the latest reading
      const names = ModuleName.literals.filter((name) =>
        Object.hasOwn(changed, name),
      );

      modules = { ...modules, ...Struct.pick(current, names) };

      for (const name of names) changedAt.set(name, latest);

      return { ...change, names };
    },

    /** Moves the figures on to `time`, adding a reading to the history. */
    tick: (time: number) => {
      if (time <= newest) return modules;

      const reading = at(time);

      // A reading from before a change doesn't take it back
      const ahead = ModuleName.literals.filter(
        (name) => (changedAt.get(name) ?? time) > time,
      );

      newest = time;
      modules = { ...reading, ...Struct.pick(modules, ahead) };
      record(history, reading, time);

      // Trimmed now and then, so a page left open doesn't grow without end
      const oldest = history.cpu[0];

      if (oldest !== undefined && oldest.time < time - span - every) {
        history = filterHistory(history, (_, read) => read >= time - span);
      }

      return modules;
    },

    history: ({ since, modules: wanted }: HistoryRequest = {}) =>
      filterHistory(
        history,
        (module, time) =>
          (since === undefined || time > since) &&
          (wanted === undefined || wanted.includes(module)),
      ),
  };
};

export type Computer = ReturnType<typeof startComputer>;
