import type { DiscordSetup } from "@timmo001/effect-system-bridge";

import type { Plain } from "./offsets";
import type { ModuleData } from "./types";

const user = {
  id: "100000000000000001",
  username: "example-user",
  global_name: "Example User",
  avatar_url: null,
};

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
      icon_url: null,
    },
    connection: { state: "VOICE_CONNECTED", last_ping: 24, average_ping: 26 },
    me: {
      user,
      nick: null,
      server_mute: false,
      server_deaf: false,
      self_mute: false,
      self_deaf: false,
      suppress: false,
      speaking: false,
      local_mute: null,
      volume: null,
    },
    members: [
      {
        user: {
          id: "100000000000000002",
          username: "example-friend",
          global_name: "Example Friend",
          avatar_url: null,
        },
        nick: null,
        server_mute: false,
        server_deaf: false,
        self_mute: false,
        self_deaf: false,
        suppress: false,
        speaking: false,
        local_mute: false,
        volume: 100,
      },
    ],
  },
  mute: false,
  deaf: false,
  input: {
    volume: 80,
    device_id: "microphone",
    devices: [{ id: "microphone", name: "Example USB Microphone" }],
  },
  output: {
    volume: 100,
    device_id: "speakers",
    devices: [{ id: "speakers", name: "Example Desk Speakers" }],
  },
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
    {
      id: "400000000000000001",
      name: "Example Chime",
      server_id: null,
      emoji: "🔔",
      emoji_url: null,
    },
  ],
  notification: null,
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
