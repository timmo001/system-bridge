import type { ModuleData } from "./types";

export const sensors: ModuleData<"sensors"> = {
  // A temperature that starts the same as the processor's or a GPU's follows it
  temperatures: [
    { key: "cpu_package", temperature: 52, high: 90, critical: 100 },
    { key: "gpu_edge", temperature: 47, high: 90, critical: 105 },
  ],
  fans: [
    {
      key: "cpu_fan",
      name: "CPU fan",
      label: "CPU fan",
      speed_rpm: 920,
      speed_min: 0,
      speed_max: 2200,
    },
  ],
  windows_sensors: null,
};
