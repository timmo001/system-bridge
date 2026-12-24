import type { ModuleData } from "./types";

const frequency = { current: 4100, min: 600, max: 5200 };

export const cpu: ModuleData<"cpu"> = {
  count: 4,
  name: "Example Core 4 Processor",
  vendor: "Example",
  family: "1",
  frequency,
  load_average: 0.96,
  load_average_5: 1.1,
  load_average_15: 0.98,
  per_cpu: [18, 31, 22, 25].map((usage, id) => ({
    id,
    frequency,
    power: null,
    times: null,
    times_percent: null,
    usage,
    voltage: null,
  })),
  power: 42,
  stats: {
    ctx_switches: 1_200_400,
    interrupts: 540_200,
    soft_interrupts: 310_100,
    syscalls: 0,
  },
  temperature: 52,
  times: null,
  times_percent: {
    user: 17,
    system: 7,
    idle: 76,
    interrupt: null,
    dpc: null,
  },
  usage: 24,
  voltage: 1.18,
};
