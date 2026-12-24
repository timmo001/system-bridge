import type { ModuleData } from "./types";

/** A battery in something connected to the computer, over Bluetooth. */
const peripheral = (name: string, model: string, percentage: number) =>
  ({
    name,
    model,
    serial: null,
    scope: "device",
    state: "discharging",
    percentage,
    time_remaining: null,
    power: null,
    voltage: null,
  }) as const;

export const battery: ModuleData<"battery"> = {
  is_charging: true,
  percentage: 76,
  time_remaining: 2700,
  state: "charging",
  power: 34,
  voltage: 15.4,
  ac_connected: true,
  batteries: [
    {
      name: "BAT0",
      model: "Example Cell 72",
      serial: null,
      scope: "system",
      state: "charging",
      percentage: 76,
      time_remaining: 2700,
      power: 34,
      voltage: 15.4,
    },
    peripheral("hid-mouse", "Wireless Mouse", 42),
    peripheral("hid-keyboard", "Wireless Keyboard", 88),
    peripheral("headset", "Headphones", 63),
  ],
};
