import { seconds } from "./offsets";
import type { ModuleData } from "./types";

const artwork = `data:image/svg+xml,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" fill="#2b4c7e"/><circle cx="32" cy="32" r="18" fill="#f2c14e"/></svg>',
)}`;

const track = {
  title: "Paper Lanterns",
  artist: "The Example Ensemble",
  album_artist: "The Example Ensemble",
  album_title: "Made-up Songs",
  duration: 214,
  is_next_enabled: true,
  is_pause_enabled: true,
  is_play_enabled: true,
  is_previous_enabled: true,
  is_seek_enabled: true,
  is_stop_enabled: true,
  playback_rate: 1,
  position: 42,
  repeat: "none",
  shuffle: false,
  thumbnail: artwork,
  track_number: 3,
  volume: 80,
};

export const media: ModuleData<"media"> = {
  ...track,
  player: "Example Player",
  players: [
    {
      ...track,
      id: "player",
      name: "Example Player",
      status: "playing",
    },
  ],
  status: "playing",
  subtitle: null,
  type: "music",
  updated_at: seconds(0),
  is_fast_forward_enabled: false,
  is_rewind_enabled: false,
};
