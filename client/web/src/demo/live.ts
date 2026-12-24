/**
 * The figures that move. Everything that changes is worked out from the data's
 * own values and the time since the page opened, and history is read off the
 * same result, so gauges, charts and tables describe one computer.
 */
import type { Modules } from "./data";

/** The modules with figures that move. */
export const liveModuleNames = [
  "battery",
  "cpu",
  "disks",
  "gpus",
  "media",
  "memory",
  "networks",
  "processes",
  "sensors",
  "system",
] as const satisfies readonly (keyof Modules)[];

/** Between -1 and 1, and 0 when the page opens. Each `seed` moves its own way. */
const wave = (elapsed: number, seed: number) =>
  0.4 * Math.sin(elapsed / (900 + seed * 61)) +
  0.4 * Math.sin(elapsed / (7 + (seed % 5))) +
  0.2 * Math.sin(elapsed / (2.3 + (seed % 7) * 0.3));

const round = (value: number) => Math.round(value * 10) / 10;

const clamp = (value: number, min: number, max: number) =>
  round(Math.min(max, Math.max(min, value)));

/** `value` changed by `change`, or still `null` when the data has none. */
const move = (value: number | null, change: (value: number) => number) =>
  value === null ? null : change(value);

type NetworkIO = NonNullable<Modules["networks"]["io"]>;

type DiskIO = NonNullable<Modules["disks"]["io_counters"]>;

/** A rate changed by `factor`. */
const scaled = (rate: number | null, factor: number) =>
  move(rate, (value) => Math.round(value * factor));

/** A running total, `elapsed` seconds on from when the page opened. */
const grown = (total: number | null, rate: number | null, elapsed: number) =>
  move(total, (value) =>
    Math.max(0, Math.round(value + (rate ?? 0) * elapsed)),
  );

const networkTraffic = (
  io: NetworkIO,
  elapsed: number,
  factor: number,
): NetworkIO => ({
  ...io,
  bytes_recv: grown(io.bytes_recv, io.bytes_recv_rate, elapsed),
  bytes_sent: grown(io.bytes_sent, io.bytes_sent_rate, elapsed),
  bytes_recv_rate: scaled(io.bytes_recv_rate, factor),
  bytes_sent_rate: scaled(io.bytes_sent_rate, factor),
});

const diskTraffic = (io: DiskIO, elapsed: number, factor: number): DiskIO => ({
  ...io,
  read_bytes: grown(io.read_bytes, io.read_bytes_rate, elapsed) ?? 0,
  write_bytes: grown(io.write_bytes, io.write_bytes_rate, elapsed) ?? 0,
  read_bytes_rate: scaled(io.read_bytes_rate, factor),
  write_bytes_rate: scaled(io.write_bytes_rate, factor),
});

/** Adds up `field` across the parts, so a total agrees with them. */
const total = <T>(
  parts: readonly (T | null)[],
  field: (part: T) => number | null,
) =>
  parts.reduce(
    (result, part) => result + (part === null ? 0 : (field(part) ?? 0)),
    0,
  );

const networkTotal = (parts: readonly (NetworkIO | null)[]): NetworkIO => ({
  bytes_sent: total(parts, (io) => io.bytes_sent),
  bytes_recv: total(parts, (io) => io.bytes_recv),
  packets_sent: total(parts, (io) => io.packets_sent),
  packets_recv: total(parts, (io) => io.packets_recv),
  errin: total(parts, (io) => io.errin),
  errout: total(parts, (io) => io.errout),
  dropin: total(parts, (io) => io.dropin),
  dropout: total(parts, (io) => io.dropout),
  bytes_sent_rate: total(parts, (io) => io.bytes_sent_rate),
  bytes_recv_rate: total(parts, (io) => io.bytes_recv_rate),
});

const diskTotal = (parts: readonly (DiskIO | null)[]): DiskIO => ({
  read_count: total(parts, (io) => io.read_count),
  write_count: total(parts, (io) => io.write_count),
  read_bytes: total(parts, (io) => io.read_bytes),
  write_bytes: total(parts, (io) => io.write_bytes),
  read_time: total(parts, (io) => io.read_time),
  write_time: total(parts, (io) => io.write_time),
  read_bytes_rate: total(parts, (io) => io.read_bytes_rate),
  write_bytes_rate: total(parts, (io) => io.write_bytes_rate),
});

/** Backends report it in capitals. */
export const isPlaying = (status: string | null | undefined) =>
  status === "PLAYING";

/** The modules `elapsed` seconds after `base`, which history runs before. */
export const modulesAt = (
  base: Modules,
  openedAt: number,
  elapsed: number,
): Modules => {
  const load = wave(elapsed, 0);
  const baseUsage = base.cpu.usage ?? 0;
  const usage = clamp(baseUsage + 14 * load, 1, 100);
  const busier = usage - baseUsage;
  const scale = baseUsage > 0 ? usage / baseUsage : 1;

  const frequency = (value: typeof base.cpu.frequency) =>
    value === null
      ? null
      : {
          ...value,
          current: move(value.current, (mhz) => Math.round(mhz + 25 * busier)),
        };

  const cpuPower = move(base.cpu.power, (power) =>
    clamp(power + 1.2 * busier, 5, 1000),
  );

  const cpu: Modules["cpu"] = {
    ...base.cpu,
    usage,
    temperature: move(base.cpu.temperature, (value) =>
      round(value + 0.4 * busier),
    ),
    power: cpuPower,
    frequency: frequency(base.cpu.frequency),
    load_average: move(
      base.cpu.load_average,
      (value) => round(value * scale * 100) / 100,
    ),
    times_percent:
      base.cpu.times_percent === null
        ? null
        : {
            ...base.cpu.times_percent,
            user: round(usage * 0.72),
            system: round(usage * 0.28),
            idle: round(100 - usage),
          },
    per_cpu: base.cpu.per_cpu.map((core, index) => ({
      ...core,
      frequency: frequency(core.frequency),
      usage: move(core.usage, (value) =>
        clamp(value + busier + 5 * wave(elapsed, 10 + index), 0, 100),
      ),
    })),
  };

  const virtual = base.memory.virtual;
  let memory: Modules["memory"] = base.memory;

  if (virtual?.total != null && virtual.percent !== null) {
    const percent = clamp(virtual.percent + 3 * wave(elapsed, 1), 0, 100);
    const used = Math.round((virtual.total * percent) / 100);
    const available = virtual.total - used;

    memory = {
      ...base.memory,
      virtual: {
        ...virtual,
        percent,
        used,
        available,
        active: used,
        free: Math.max(
          0,
          available - (virtual.cached ?? 0) - (virtual.buffers ?? 0),
        ),
      },
    };
  }

  let gpuPowerChange = 0;

  const gpus = base.gpus.map((gpu, index) => {
    const coreLoad = move(gpu.core_load, (value) =>
      clamp(value + 12 * wave(elapsed, 5 + index), 0, 100),
    );

    const change = (coreLoad ?? 0) - (gpu.core_load ?? 0);

    const memoryLoad = move(gpu.memory_load, (value) =>
      clamp(value + 2 * wave(elapsed, 6 + index), 0, 100),
    );

    const power = move(gpu.power_usage, (value) =>
      clamp(value + 1.1 * change, 1, 2000),
    );

    const used =
      gpu.memory_total === null || memoryLoad === null
        ? gpu.memory_used
        : Math.round((gpu.memory_total * memoryLoad) / 100);

    gpuPowerChange += (power ?? 0) - (gpu.power_usage ?? 0);

    return {
      ...gpu,
      core_load: coreLoad,
      core_clock: move(gpu.core_clock, (mhz) => Math.round(mhz + 10 * change)),
      memory_load: memoryLoad,
      memory_used: used,
      memory_free:
        gpu.memory_total === null || used === null
          ? gpu.memory_free
          : gpu.memory_total - used,
      power_usage: power,
      temperature: move(gpu.temperature, (value) =>
        round(value + 0.3 * change),
      ),
    };
  });

  const interfaces = base.networks.networks.map((network, index) => ({
    ...network,
    io:
      network.io === null
        ? null
        : networkTraffic(
            network.io,
            elapsed,
            1 + 0.6 * wave(elapsed, 20 + index),
          ),
  }));

  const drives = base.disks.devices.map((drive, index) => ({
    ...drive,
    temperature: move(drive.temperature, (value) =>
      round(value + 2 * wave(elapsed, 31 + index)),
    ),
    io_counters:
      drive.io_counters === null
        ? null
        : diskTraffic(
            drive.io_counters,
            elapsed,
            1 + 0.8 * wave(elapsed, 30 + index),
          ),
  }));

  const temperatures = base.sensors.temperatures.map((sensor, index) => {
    const gpu = base.gpus.findIndex(
      (part) => part.temperature === sensor.temperature,
    );

    const followed =
      sensor.temperature === base.cpu.temperature
        ? cpu.temperature
        : gpus[gpu]?.temperature;

    return {
      ...sensor,
      temperature:
        followed ?? round(sensor.temperature + wave(elapsed, 40 + index)),
    };
  });

  const percentage = move(base.battery.percentage, (value) =>
    Math.round(clamp(value + 6 * Math.sin(elapsed / 5000), 0, 100)),
  );

  // A paused position stands still, and a playing one goes round its track
  const position = (part: {
    readonly position: number | null;
    readonly duration: number | null;
  }) =>
    move(part.position, (from) =>
      part.duration
        ? Math.round(
            (((from + elapsed) % part.duration) + part.duration) %
              part.duration,
          )
        : from,
    );

  const playing = isPlaying(base.media.status);

  const anyPlaying =
    playing || base.media.players.some((player) => isPlaying(player.status));

  const awakeOver =
    base.system.keep_awake_until !== null &&
    base.system.keep_awake_until <= openedAt / 1000 + elapsed;

  return {
    ...base,
    cpu,
    memory,
    gpus,
    networks: {
      ...base.networks,
      networks: interfaces,
      io: networkTotal(interfaces.map((network) => network.io)),
    },
    disks: {
      ...base.disks,
      devices: drives,
      io_counters: diskTotal(drives.map((drive) => drive.io_counters)),
    },
    sensors: {
      ...base.sensors,
      temperatures,
      fans: base.sensors.fans.map((fan, index) => ({
        ...fan,
        speed_rpm: move(fan.speed_rpm, (rpm) =>
          Math.round(rpm + 12 * busier + 15 * wave(elapsed, 50 + index)),
        ),
      })),
    },
    processes: base.processes.map((process, index) => ({
      ...process,
      cpu_usage: move(process.cpu_usage, (value) =>
        round(value * scale * (1 + 0.1 * wave(elapsed, 60 + index))),
      ),
    })),
    battery: {
      ...base.battery,
      percentage,
      batteries: base.battery.batteries.map((part) =>
        part.scope === "system" ? { ...part, percentage } : part,
      ),
    },
    media: {
      ...base.media,
      ...(playing && { position: position(base.media) }),
      ...(anyPlaying && {
        updated_at: Math.round((openedAt + elapsed * 1000) / 1000),
      }),
      players: base.media.players.map((player) =>
        isPlaying(player.status)
          ? { ...player, position: position(player) }
          : player,
      ),
    },
    system: {
      ...base.system,
      ...(awakeOver && { keep_awake: false, keep_awake_until: null }),
      uptime: Math.round(base.system.uptime + Math.max(0, elapsed)),
      power_usage: move(base.system.power_usage, (value) =>
        round(value + (cpuPower ?? 0) - (base.cpu.power ?? 0) + gpuPowerChange),
      ),
    },
  };
};

export type Samples = { time: number; value: number }[];

export interface Series {
  id: string;
  samples: Samples;
}

interface GpuSeries {
  id: string;
  core_load: Samples;
  memory_load: Samples;
  temperature: Samples;
  power: Samples;
}

/** The history as it's built up, in the shape `GET_HISTORY` answers. */
export interface History {
  cpu: Samples;
  cpu_temperature: Samples;
  cpu_frequency: Samples;
  cpu_power: Samples;
  load_average: Samples;
  memory: Samples;
  swap: Samples;
  battery: Samples;
  system_power: Samples;
  network_receive: Samples;
  network_send: Samples;
  disk_read: Samples;
  disk_write: Samples;
  disk_temperatures: Series[];
  gpus: GpuSeries[];
  temperatures: Series[];
  fans: Series[];
}

export const emptyHistory = (): History => ({
  cpu: [],
  cpu_temperature: [],
  cpu_frequency: [],
  cpu_power: [],
  load_average: [],
  memory: [],
  swap: [],
  battery: [],
  system_power: [],
  network_receive: [],
  network_send: [],
  disk_read: [],
  disk_write: [],
  disk_temperatures: [],
  gpus: [],
  temperatures: [],
  fans: [],
});

const add = (
  samples: Samples,
  time: number,
  value: number | null | undefined,
) => {
  if (value != null) samples.push({ time, value });
};

const series = (list: Series[], id: string) => {
  let found = list.find((entry) => entry.id === id);

  if (found === undefined) {
    found = { id, samples: [] };
    list.push(found);
  }

  return found.samples;
};

/** Adds the reading `modules` show at `time` to the history. */
export const record = (history: History, modules: Modules, time: number) => {
  const { cpu, memory, battery, system, networks, disks } = modules;

  add(history.cpu, time, cpu.usage);
  add(history.cpu_temperature, time, cpu.temperature);
  add(history.cpu_frequency, time, cpu.frequency?.current);
  add(history.cpu_power, time, cpu.power);
  add(history.load_average, time, cpu.load_average);
  add(history.memory, time, memory.virtual?.percent);
  add(history.swap, time, memory.swap?.percent);
  add(history.battery, time, battery.percentage);
  add(history.system_power, time, system.power_usage);
  add(history.network_receive, time, networks.io?.bytes_recv_rate);
  add(history.network_send, time, networks.io?.bytes_sent_rate);
  add(history.disk_read, time, disks.io_counters?.read_bytes_rate);
  add(history.disk_write, time, disks.io_counters?.write_bytes_rate);

  for (const drive of disks.devices) {
    add(series(history.disk_temperatures, drive.name), time, drive.temperature);
  }

  for (const gpu of modules.gpus) {
    let entry = history.gpus.find((found) => found.id === gpu.id);

    if (entry === undefined) {
      entry = {
        id: gpu.id,
        core_load: [],
        memory_load: [],
        temperature: [],
        power: [],
      };
      history.gpus.push(entry);
    }

    add(entry.core_load, time, gpu.core_load);
    add(entry.memory_load, time, gpu.memory_load);
    add(entry.temperature, time, gpu.temperature);
    add(entry.power, time, gpu.power_usage);
  }

  for (const sensor of modules.sensors.temperatures) {
    add(series(history.temperatures, sensor.key), time, sensor.temperature);
  }

  for (const fan of modules.sensors.fans) {
    add(series(history.fans, fan.key), time, fan.speed_rpm);
  }
};
