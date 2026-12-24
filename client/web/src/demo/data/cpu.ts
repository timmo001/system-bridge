import type { ModuleData } from "./types";

const frequency = { current: 3400, min: 600, max: 5200 };

export const cpu: ModuleData<"cpu"> = {
  count: 8,
  name: "Example Core 8 Processor",
  vendor: "Example",
  family: "1",
  frequency,
  load_average: 1.92,
  load_average_5: 2.14,
  load_average_15: 1.86,
  // These average to `usage`
  per_cpu: [38, 12, 31, 17, 29, 21, 26, 18].map((usage, id) => ({
    id,
    frequency: { ...frequency, current: 2700 + usage * 29 },
    power: null,
    times: null,
    times_percent: null,
    usage,
    voltage: null,
  })),
  power: 28,
  stats: {
    ctx_switches: 184_200_400,
    interrupts: 92_540_200,
    soft_interrupts: 41_310_100,
    syscalls: 0,
  },
  temperature: 54,
  times: {
    user: 148_200,
    system: 57_600,
    idle: 1_868_000,
    interrupt: null,
    dpc: null,
  },
  times_percent: {
    user: 17.3,
    system: 6.7,
    idle: 76,
    interrupt: null,
    dpc: null,
  },
  usage: 24,
  voltage: 1.18,
};
