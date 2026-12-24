import type { ModuleData } from "./types";

export const battery: ModuleData<"battery"> = {
  is_charging: false,
  percentage: 76,
  time_remaining: 14_400,
  state: "discharging",
  power: 18,
  voltage: 15.4,
  ac_connected: false,
  batteries: [
    {
      name: "BAT0",
      model: "Example Cell 60",
      serial: null,
      scope: "system",
      state: "discharging",
      percentage: 76,
      time_remaining: 14_400,
      power: 18,
      voltage: 15.4,
    },
  ],
};
