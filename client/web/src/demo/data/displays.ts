import type { ModuleData } from "./types";

export const displays: ModuleData<"displays"> = [
  {
    id: "DP-1",
    name: "Example 27in Display",
    resolution_horizontal: 2560,
    resolution_vertical: 1440,
    x: 0,
    y: 0,
    width: 597,
    height: 336,
    is_primary: true,
    pixel_clock: null,
    refresh_rate: 144,
    brightness: 70,
    power_state: "on",
  },
  {
    id: "eDP-1",
    name: "Example Laptop Display",
    resolution_horizontal: 1920,
    resolution_vertical: 1200,
    x: 2560,
    y: 240,
    width: 302,
    height: 189,
    is_primary: false,
    pixel_clock: null,
    refresh_rate: 60,
    brightness: 55,
    power_state: "on",
  },
];
