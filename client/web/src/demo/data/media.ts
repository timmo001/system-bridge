import { cover } from "./art";
import { seconds } from "./offsets";
import type { ModuleData } from "./types";

const controls = {
  is_next_enabled: true,
  is_pause_enabled: true,
  is_play_enabled: true,
  is_previous_enabled: true,
  is_seek_enabled: true,
  is_stop_enabled: true,
  playback_rate: 1,
};

const playing = {
  ...controls,
  title: "Greensleeves",
  artist: "Traditional",
  album_artist: "Traditional",
  album_title: "Folk Tunes",
  duration: 214,
  position: 42,
  repeat: "none",
  shuffle: false,
  thumbnail: cover("#2b4c7e", "#f2c14e", "#3f7d5c"),
  track_number: 3,
  // Media volume is a fraction, unlike the audio devices'
  volume: 0.8,
};

const paused = {
  ...controls,
  title: "Shenandoah",
  artist: "Traditional",
  album_artist: "Traditional",
  album_title: "Evening Songs",
  duration: 187,
  position: 95,
  repeat: "none",
  shuffle: false,
  thumbnail: cover("#7a3e6a", "#f6d6a8", "#2f3b63"),
  track_number: 1,
  volume: 1,
};

export const media: ModuleData<"media"> = {
  ...playing,
  player: "Strawberry",
  players: [
    { ...playing, id: "strawberry", name: "Strawberry", status: "playing" },
    { ...paused, id: "firefox", name: "Firefox", status: "paused" },
  ],
  status: "playing",
  subtitle: null,
  type: "music",
  updated_at: seconds(0),
  is_fast_forward_enabled: false,
  is_rewind_enabled: false,
};
