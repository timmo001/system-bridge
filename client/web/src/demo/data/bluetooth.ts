import type { ModuleData } from "./types";

export const bluetooth: ModuleData<"bluetooth"> = {
  powered: true,
  devices: [
    {
      address: "00:00:5e:00:53:20",
      name: "Example Headphones",
      type: "audio-headset",
      connected: true,
    },
  ],
};
