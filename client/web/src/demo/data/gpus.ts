import { MiB } from "./offsets";
import type { ModuleData } from "./types";

export const gpus: ModuleData<"gpus"> = [
  {
    id: "gpu0",
    name: "Example Graphics 8",
    core_clock: 1850,
    core_load: 22,
    decoder_load: 3,
    encoder_load: 0,
    fan_speed: 1100,
    fan_speed_percent: 34,
    memory_clock: 7000,
    memory_load: 25,
    memory_free: 6144 * MiB,
    memory_used: 2048 * MiB,
    memory_total: 8192 * MiB,
    performance_state: "P2",
    power_limit: 180,
    power_usage: 38,
    temperature: 47,
  },
];
