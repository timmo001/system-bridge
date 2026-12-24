import type {
  CommandPrefab,
  Settings,
  SettingsCommandDefinition,
} from "@timmo001/effect-system-bridge";

import type { Plain } from "./offsets";

const lock: Plain<SettingsCommandDefinition> = {
  id: "lock",
  name: "Lock the screen",
  command: "/usr/bin/example-lock",
  workingDir: "",
  arguments: [],
  // The `id` of the ready-made command it was added from
  prefab: "lock",
};

export const settings: Plain<Settings> = {
  autostart: true,
  systemTray: true,
  hotkeys: [],
  logLevel: "INFO",
  cameras: { capture: false },
  commands: { allowlist: [lock] },
  desktop: { windowTitles: true, hyprlandCode: false },
  disks: { allowedSecondaryMountPoints: [] },
  media: { directories: [{ name: "Music", path: "/home/demo/Music" }] },
  theme: "",
};

/** The ready-made commands the computer offers to add. */
export const commandPrefabs: readonly Plain<CommandPrefab>[] = [
  {
    id: "lock",
    name: "Lock the screen",
    description: "Locks the session",
    available: true,
    command: "/usr/bin/example-lock",
    arguments: [],
    reason: "",
  },
];
