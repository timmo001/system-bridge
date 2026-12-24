import type { ModuleData } from "./types";

const device = (
  last: string,
  name: string,
  type: string,
  connected: boolean,
) => ({ address: `00:00:5e:00:53:${last}`, name, type, connected });

export const bluetooth: ModuleData<"bluetooth"> = {
  powered: true,
  devices: [
    device("20", "Headphones", "audio-headset", true),
    device("21", "Wireless Mouse", "input-mouse", true),
    device("22", "Wireless Keyboard", "input-keyboard", true),
    device("23", "Kitchen Speaker", "audio-card", false),
    device("24", "Game Controller", "input-gaming", false),
    device("25", "Example Phone", "phone", false),
  ],
};
