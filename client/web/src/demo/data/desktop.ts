import type {
  HyprlandCursorPosition,
  HyprlandEvent,
  HyprlandLog,
  HyprlandOptionValue,
} from "@timmo001/effect-system-bridge";

import type { Plain } from "./offsets";
import type { ModuleData } from "./types";

type Display = "DP-1" | "eDP-1";

/** An open window, with what Hyprland alone knows about it. */
const open = (
  id: string,
  app: string,
  title: string,
  pid: number,
  workspace: string,
  display: Display,
  [x, y, width, height]: [number, number, number, number],
  { focused = false, floating = false, idle = false, history = 0 } = {},
) => ({
  window: {
    id,
    app,
    title,
    pid,
    workspace,
    display,
    x,
    y,
    width,
    height,
    focused,
    fullscreen: false,
    maximised: false,
    minimised: false,
    floating,
    urgent: false,
    inhibiting_idle: idle,
    content_type: null,
  },
  hyprland: {
    fullscreen_mode: "none" as const,
    pinned: false,
    xwayland: app === "discord",
    hidden: false,
    group: [],
    swallowing: null,
    tags: floating ? ["floating"] : [],
    focus_history: history,
    initial_app: app,
    xdg_tag: null,
    xdg_description: null,
    tearing_hint: false,
    visible: ["1", "3"].includes(workspace),
    stable_id: id,
    initial_title: app,
  },
});

const windows = [
  open(
    "1",
    "Alacritty",
    "notes.md - Neovim",
    2101,
    "1",
    "DP-1",
    [0, 26, 1280, 1414],
    { focused: true },
  ),
  open("2", "Alacritty", "btop", 2201, "1", "DP-1", [1280, 26, 1280, 1414], {
    history: 2,
  }),
  open(
    "3",
    "firefox",
    "Shenandoah - Mozilla Firefox",
    2400,
    "2",
    "DP-1",
    [0, 26, 2560, 1414],
    { history: 1 },
  ),
  open(
    "4",
    "discord",
    "Example Lounge - Discord",
    2800,
    "3",
    "eDP-1",
    [2560, 266, 1920, 1174],
    { idle: true, history: 3 },
  ),
  open(
    "5",
    "org.strawberrymusicplayer.strawberry",
    "Greensleeves - Strawberry",
    3100,
    "4",
    "eDP-1",
    [2560, 266, 1920, 1174],
    { history: 4 },
  ),
  open(
    "6",
    "org.gnome.Nautilus",
    "Music",
    3300,
    "4",
    "eDP-1",
    [3060, 440, 920, 620],
    { floating: true, history: 5 },
  ),
  open(
    "7",
    "Alacritty",
    "Scratchpad",
    3400,
    "special:scratchpad",
    "DP-1",
    [640, 360, 1280, 720],
    { floating: true, history: 6 },
  ),
];

const workspace = (
  id: string,
  display: Display,
  { active = false, focused = false } = {},
) => ({
  id,
  name: id,
  display,
  active,
  focused,
  special: id.startsWith("special:"),
  windows: windows.filter((entry) => entry.window.workspace === id).length,
  fullscreen: false,
});

const workspaces = [
  workspace("1", "DP-1", { active: true, focused: true }),
  workspace("2", "DP-1"),
  workspace("3", "eDP-1", { active: true }),
  workspace("4", "eDP-1"),
  workspace("special:scratchpad", "DP-1"),
];

const display = (scale: number, refreshVrr: boolean) => ({
  scale,
  transform: 0,
  vrr: refreshVrr,
  tearing: false,
  direct_scanout: false,
  colour_preset: "srgb",
  format: "XRGB8888",
  dpms: true,
  mirror_of: null,
  reserved: { top: 26, right: 0, bottom: 0, left: 0 },
  special_workspace: null,
  layers: {
    background: ["wallpaper"],
    bottom: [],
    top: ["omarchy-bar"],
    overlay: [],
  },
});

const keyboard = (name: string, main: boolean) => ({
  name,
  layouts: ["gb", "us"],
  variant: null,
  options: "compose:caps",
  active_layout: 0,
  active_keymap: "English (UK)",
  main,
});

const bind = (
  keys: string,
  description: string,
  dispatcher: string,
  argument: string | null = null,
  { locked = false, repeat = false } = {},
) => {
  const parts = keys.split("+");

  return {
    modifiers: parts.slice(0, -1),
    key: parts.at(-1) ?? keys,
    submap: null,
    description,
    dispatcher,
    argument,
    locked,
    release: false,
    repeat,
    long_press: false,
    non_consuming: false,
  };
};

const boolOption = (name: string, value: boolean) =>
  ({ name, type: "bool", bool: value, int: null }) as const;

const intOption = (name: string, value: number) =>
  ({ name, type: "int", bool: null, int: value }) as const;

const fn = (name: string) => ({ name, arguments: [], returns: "void" });

export const desktop: ModuleData<"desktop"> = {
  compositor: "hyprland",
  focused_window: "1",
  focused_workspace: "1",
  focused_display: "DP-1",
  keyboard: {
    layout: "English (UK)",
    name: "example-wireless-keyboard",
    layouts: ["English (UK)", "English (US)"],
  },
  windows: windows.map((entry) => entry.window),
  workspaces,
  hyprland: {
    version: {
      version: "0.50.0",
      tag: "v0.50.0",
      commit: "0000000000000000000000000000000000000000",
      branch: "main",
      config_provider: "lua",
      backend: "drm",
    },
    submap: null,
    screencasts: [],
    config_errors: [],
    config_notices: ["gestures.workspace_swipe has been renamed"],
    group_lock: false,
    displays: { "DP-1": display(1, true), "eDP-1": display(1, false) },
    keyboards: [
      keyboard("example-laptop-keyboard", false),
      keyboard("example-wireless-keyboard", true),
    ],
    mice: [
      { name: "example-wireless-mouse", speed: 0, scroll_factor: 1 },
      { name: "example-touchpad", speed: 0.2, scroll_factor: 0.4 },
    ],
    tablets: [],
    touch: [],
    switches: ["Lid Switch"],
    binds: [
      bind("SUPER+Return", "Open a terminal", "exec", "alacritty"),
      bind("SUPER+B", "Open the browser", "exec", "firefox"),
      bind("SUPER+F", "Open files", "exec", "nautilus"),
      bind("SUPER+Space", "Open the launcher", "exec", "omarchy-menu"),
      bind("SUPER+W", "Close the window", "killactive"),
      bind("SUPER+T", "Toggle floating", "togglefloating"),
      bind("SUPER+1", "Go to workspace 1", "workspace", "1"),
      bind("SUPER+2", "Go to workspace 2", "workspace", "2"),
      bind("SUPER+S", "Show the scratchpad", "togglespecialworkspace"),
      bind("SUPER+L", "Lock the screen", "exec", "loginctl lock-session", {
        locked: true,
      }),
      bind("XF86AudioRaiseVolume", "Volume up", "exec", "wpctl", {
        locked: true,
        repeat: true,
      }),
      bind("XF86AudioLowerVolume", "Volume down", "exec", "wpctl", {
        locked: true,
        repeat: true,
      }),
    ],
    global_shortcuts: [
      { name: "example:toggle-mute", description: "Toggle mute" },
      { name: "example:push-to-talk", description: "Push to talk" },
    ],
    windows: Object.fromEntries(
      windows.map((entry) => [entry.window.id, entry.hyprland]),
    ),
    workspaces: Object.fromEntries(
      workspaces.map((entry) => [
        entry.id,
        {
          layout: "dwindle",
          persistent: ["1", "2"].includes(entry.id),
          last_window:
            windows.find((found) => found.window.workspace === entry.id)?.window
              .id ?? null,
        },
      ]),
    ),
    options: [
      boolOption("animations:enabled", true),
      boolOption("decoration:blur:enabled", true),
      intOption("decoration:rounding", 0),
      intOption("general:border_size", 2),
      intOption("input:follow_mouse", 1),
      intOption("misc:vrr", 1),
    ],
  },
  omarchy: {
    menus: [
      { id: "root", name: "Menu", aliases: [] },
      { id: "apps", name: "Apps", aliases: ["applications"] },
      { id: "capture", name: "Capture", aliases: ["screenshot"] },
      { id: "style", name: "Style", aliases: ["theme"] },
      { id: "system", name: "System", aliases: ["power"] },
    ],
    panels: [
      { id: "audio", name: "Audio" },
      { id: "bluetooth", name: "Bluetooth" },
      { id: "network", name: "Network" },
      { id: "power", name: "Power" },
    ],
    targets: [
      { name: "bar", functions: [fn("toggle")] },
      { name: "idle", functions: [fn("pause"), fn("resume")] },
      { name: "notifications", functions: [fn("clear"), fn("toggleSilence")] },
    ],
  },
};

/** What the Hyprland tools that only read answer with. */
export const hyprlandReads: Plain<{
  option: HyprlandOptionValue;
  cursor: HyprlandCursorPosition;
  log: HyprlandLog;
}> = {
  option: {
    name: "animations:enabled",
    type: "bool",
    set: true,
    bool: true,
    int: null,
    vec2: [],
    float: null,
    string: null,
  },
  cursor: { x: 1280, y: 720 },
  log: {
    lines: [
      "[LOG] Example compositor started",
      "[LOG] Monitor DP-1 connected at 2560x1440",
      "[LOG] Monitor eDP-1 connected at 1920x1200",
      "[WARN] gestures.workspace_swipe has been renamed",
      "[LOG] Workspace 3 moved to eDP-1",
    ],
  },
};

/** Events sent in turn while the page is open. */
export const hyprlandEvents: readonly Plain<HyprlandEvent>[] = [
  { data: "demo-workspace-ready" },
  { data: "demo-focus-changed" },
];
