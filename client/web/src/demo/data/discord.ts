import type { DiscordSetup } from "@timmo001/effect-system-bridge";

import { avatar } from "./art";
import type { Plain } from "./offsets";
import type { ModuleData } from "./types";

const person = (last: number, name: string, colour: string) => ({
  id: `10000000000000000${last}`,
  username: name.toLowerCase().replaceAll(" ", "-"),
  global_name: name,
  avatar_url: avatar(colour),
});

const user = person(1, "Example User", "#3f6fb5");

const member = (
  who: ReturnType<typeof person>,
  overrides: {
    readonly self_mute?: boolean;
    readonly self_deaf?: boolean;
    readonly speaking?: boolean;
    readonly local_mute?: boolean | null;
    readonly volume?: number | null;
  } = {},
) => ({
  user: who,
  nick: null,
  server_mute: false,
  server_deaf: false,
  self_mute: false,
  self_deaf: false,
  suppress: false,
  speaking: false,
  local_mute: false,
  volume: 100,
  ...overrides,
});

const friend = person(2, "Example Friend", "#3f7d5c");

const inputs = [
  { id: "microphone", name: "USB Microphone" },
  { id: "webcam-microphone", name: "Camera Microphone" },
  { id: "headset-microphone", name: "Headset Microphone" },
];

const outputs = [
  { id: "speakers", name: "Desk Speakers" },
  { id: "headphones", name: "Headphones" },
  { id: "display-audio", name: "Monitor" },
];

const sound = (last: number, name: string, emoji: string) => ({
  id: `40000000000000000${last}`,
  name,
  server_id: null,
  emoji,
  emoji_url: null,
});

export const discord: ModuleData<"discord"> = {
  connected: true,
  authenticated: true,
  user,
  call: {
    channel: {
      id: "200000000000000001",
      name: "Example Lounge",
      type: "voice",
      bitrate: 64_000,
      user_limit: 10,
    },
    server: {
      id: "300000000000000001",
      name: "Example Server",
      icon_url: avatar("#7a3e6a"),
    },
    connection: { state: "VOICE_CONNECTED", last_ping: 24, average_ping: 26 },
    me: member(user, { local_mute: null, volume: null }),
    members: [
      member(friend, { speaking: true }),
      member(person(3, "Example Colleague", "#b5613f"), { self_mute: true }),
      member(person(4, "Example Neighbour", "#6a5acd"), {
        self_mute: true,
        self_deaf: true,
        volume: 80,
      }),
    ],
  },
  mute: false,
  deaf: false,
  input: { volume: 80, device_id: "microphone", devices: inputs },
  output: { volume: 100, device_id: "headphones", devices: outputs },
  mode: {
    type: "VOICE_ACTIVITY",
    auto_threshold: true,
    threshold: -40,
    delay: 100,
  },
  processing: {
    noise_suppression: true,
    echo_cancellation: true,
    automatic_gain_control: true,
  },
  qos: true,
  silence_warning: true,
  video: false,
  screenshare: false,
  sounds: [
    sound(1, "Example Chime", "🔔"),
    sound(2, "Drum roll", "🥁"),
    sound(3, "Applause", "👏"),
    sound(4, "Kettle's boiled", "🫖"),
  ],
  notification: {
    message_id: "600000000000000001",
    channel_id: "200000000000000002",
    title: "Example Friend (#general)",
    body: "The recording is in the shared folder",
    icon_url: friend.avatar_url,
  },
  error: null,
};

export const discordSetup: Plain<DiscordSetup> = {
  configured: true,
  clientId: "500000000000000001",
  redirectUri: "http://localhost",
  running: true,
  connected: true,
  authenticated: true,
  error: "",
};
