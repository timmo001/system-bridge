import type { ModuleData } from "./types";

export const audio: ModuleData<"audio"> = {
  outputs: [
    {
      id: "speakers",
      name: "Example Desk Speakers",
      volume: 45,
      muted: false,
      default: true,
    },
  ],
  inputs: [
    {
      id: "microphone",
      name: "Example USB Microphone",
      volume: 70,
      muted: false,
      default: true,
    },
  ],
  apps: [
    {
      id: "player",
      name: "Example Player",
      title: "Paper Lanterns",
      volume: 80,
      muted: false,
      playing: true,
      output: "speakers",
    },
  ],
};
