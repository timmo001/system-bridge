import type {
  CommandPrefab,
  Settings,
  SettingsCommandDefinition,
} from "@timmo001/effect-system-bridge";

import type { Plain } from "./offsets";

const command = (
  id: string,
  name: string,
  path: string,
  args: readonly string[],
  { workingDir = "", prefab = "" } = {},
): Plain<SettingsCommandDefinition> => ({
  id,
  name,
  command: path,
  workingDir,
  arguments: args,
  // The `id` of the ready-made command it was added from, if any
  prefab,
});

export const settings: Plain<Settings> = {
  autostart: true,
  systemTray: true,
  hotkeys: [],
  logLevel: "INFO",
  cameras: { capture: false },
  commands: {
    allowlist: [
      command(
        "lock",
        "Lock the screen",
        "/usr/bin/loginctl",
        ["lock-session"],
        {
          prefab: "lock",
        },
      ),
      command("suspend", "Suspend", "/usr/bin/systemctl", ["suspend"], {
        prefab: "suspend",
      }),
      command("backup", "Back up now", "/home/demo/.local/bin/backup.sh", [], {
        workingDir: "/home/demo",
      }),
      command(
        "notes",
        "Pull the notes",
        "/usr/bin/git",
        ["pull", "--ff-only"],
        {
          workingDir: "/home/demo/notes",
        },
      ),
    ],
  },
  desktop: { windowTitles: true, hyprlandCode: false },
  disks: { allowedSecondaryMountPoints: ["/srv/music"] },
  media: {
    directories: [
      { name: "Music", path: "/home/demo/Music" },
      { name: "Videos", path: "/home/demo/Videos" },
      { name: "Shared recordings", path: "/mnt/data/recordings" },
    ],
  },
  theme: "",
};

const prefab = (
  id: string,
  name: string,
  description: string,
  path: string,
  args: string[],
  reason = "",
): Plain<CommandPrefab> => ({
  id,
  name,
  description,
  available: reason === "",
  command: path,
  arguments: args,
  reason,
});

/** The ready-made commands the computer offers to add. */
export const commandPrefabs: readonly Plain<CommandPrefab>[] = [
  prefab("lock", "Lock the screen", "Locks the session", "/usr/bin/loginctl", [
    "lock-session",
  ]),
  prefab(
    "suspend",
    "Suspend",
    "Puts the computer to sleep",
    "/usr/bin/systemctl",
    ["suspend"],
  ),
  prefab("restart", "Restart", "Restarts the computer", "/usr/bin/systemctl", [
    "reboot",
  ]),
  prefab(
    "shutdown",
    "Shut down",
    "Turns the computer off",
    "/usr/bin/systemctl",
    ["poweroff"],
  ),
  prefab(
    "hibernate",
    "Hibernate",
    "Saves the session to disk and turns off",
    "/usr/bin/systemctl",
    ["hibernate"],
    "Swap is smaller than memory",
  ),
];
