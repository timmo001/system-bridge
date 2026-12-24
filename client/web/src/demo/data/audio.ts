import type { ModuleData } from "./types";

const device = (
  id: string,
  name: string,
  volume: number,
  { muted = false, preferred = false } = {},
) => ({ id, name, volume, muted, default: preferred });

export const audio: ModuleData<"audio"> = {
  outputs: [
    device("speakers", "Desk Speakers", 45, { preferred: true }),
    device("headphones", "Headphones", 60),
    device("display-audio", "Monitor", 100, { muted: true }),
  ],
  inputs: [
    device("microphone", "USB Microphone", 70, { preferred: true }),
    device("webcam-microphone", "Camera Microphone", 55),
    device("headset-microphone", "Headset Microphone", 80, {
      muted: true,
    }),
  ],
  apps: [
    {
      id: "strawberry",
      name: "Strawberry",
      title: "Greensleeves",
      volume: 80,
      muted: false,
      playing: true,
      output: "speakers",
    },
    {
      id: "firefox",
      name: "Firefox",
      title: "Shenandoah",
      volume: 100,
      muted: false,
      playing: false,
      output: "speakers",
    },
    {
      id: "discord",
      name: "Discord",
      title: "Voice call",
      volume: 90,
      muted: false,
      playing: true,
      output: "headphones",
    },
  ],
};
