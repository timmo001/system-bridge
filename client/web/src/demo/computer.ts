/** The made-up computer while the page is open: what it reads now and before. */
import {
  ModuleName,
  type HistoryRequest,
} from "@timmo001/effect-system-bridge";
import { Struct } from "effect";

import { demoData } from "./data";
import { changes, type Payload } from "./held";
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

  return {
    data,

    /** The modules as of the latest tick or change. */
    modules: () => modules,

    settings: () => settings,

    /**
     * Makes a held change, naming the modules it changed, or `undefined` when
     * it's one the demo doesn't make.
     */
    change: (event: keyof typeof changes, request: Payload) => {
      const time = Math.max(now(), newest);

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

      if (change === undefined) return undefined;

      base = { ...base, ...change.modules };
      settings = change.settings ?? settings;

      const current = at(time);

      // Only what changed, so the rest still matches the latest reading
      const names = ModuleName.literals.filter((name) =>
        Object.hasOwn(change.modules, name),
      );

      modules = { ...modules, ...Struct.pick(current, names) };

      return { ...change, names };
    },

    /** Moves the figures on to `time`, adding a reading to the history. */
    tick: (time: number) => {
      if (time <= newest) return modules;

      newest = time;
      modules = at(time);
      record(history, modules, time);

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
