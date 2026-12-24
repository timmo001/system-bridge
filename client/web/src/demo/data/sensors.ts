import type { ModuleData } from "./types";

const temperature = (
  key: string,
  value: number,
  high = 90,
  critical = 100,
) => ({ key, temperature: value, high, critical });

const fan = (key: string, name: string, speed: number, max: number) => ({
  key,
  name,
  label: name,
  speed_rpm: speed,
  speed_min: 0,
  speed_max: max,
});

export const sensors: ModuleData<"sensors"> = {
  // One that starts the same as the processor's or a GPU's follows it, so no
  // other sensor may have 54, 49 or 45
  temperatures: [
    temperature("cpu_package", 54),
    temperature("cpu_core_0", 52),
    temperature("cpu_core_1", 53),
    temperature("cpu_core_2", 51),
    temperature("cpu_core_3", 55),
    temperature("gpu_edge", 49, 90, 105),
    temperature("integrated_gpu", 45, 90, 105),
    temperature("chipset", 47, 85, 95),
    temperature("memory", 39, 70, 85),
    temperature("wireless", 42, 75, 90),
    temperature("ambient", 33, 50, 60),
  ],
  fans: [
    fan("cpu_fan", "CPU fan", 1480, 4800),
    fan("system_fan", "System fan", 1150, 3600),
  ],
  windows_sensors: null,
};
