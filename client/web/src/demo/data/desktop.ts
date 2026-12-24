import type {
  HyprlandCursorPosition,
  HyprlandEvent,
  HyprlandLog,
  HyprlandOptionValue,
} from "@timmo001/effect-system-bridge";

import type { Plain } from "./offsets";
import type { ModuleData } from "./types";

export const desktop: ModuleData<"desktop"> = {
  compositor: "hyprland",
  focused_window: "1",
  focused_workspace: "1",
  focused_display: "DP-1",
  keyboard: {
    layout: "English (UK)",
    name: "example-keyboard",
    layouts: ["English (UK)", "English (US)"],
  },
  windows: [
    {
      id: "1",
      app: "example-editor",
      title: "notes.md - Editor",
      pid: 2001,
      workspace: "1",
      display: "DP-1",
      x: 0,
      y: 0,
      width: 2560,
      height: 1440,
      focused: true,
      fullscreen: false,
      maximised: false,
      minimised: false,
      floating: false,
      urgent: false,
      inhibiting_idle: false,
      content_type: null,
    },
  ],
  workspaces: [
    {
      id: "1",
      name: "1",
      display: "DP-1",
      active: true,
      focused: true,
      special: false,
      windows: 1,
      fullscreen: false,
    },
  ],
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
    config_notices: [],
    group_lock: false,
    displays: {
      "DP-1": {
        scale: 1,
        transform: 0,
        vrr: false,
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
          top: ["bar"],
          overlay: [],
        },
      },
    },
    keyboards: [
      {
        name: "example-keyboard",
        layouts: ["gb", "us"],
        variant: null,
        options: null,
        active_layout: 0,
        active_keymap: "English (UK)",
        main: true,
      },
    ],
    mice: [{ name: "example-mouse", speed: 0, scroll_factor: 1 }],
    tablets: [],
    touch: [],
    switches: [],
    binds: [
      {
        modifiers: ["SUPER"],
        key: "Return",
        submap: null,
        description: "Open a terminal",
        dispatcher: "exec",
        argument: "example-terminal",
        locked: false,
        release: false,
        repeat: false,
        long_press: false,
        non_consuming: false,
      },
    ],
    global_shortcuts: [
      { name: "example:toggle-mute", description: "Toggle mute" },
    ],
    windows: {
      "1": {
        fullscreen_mode: "none",
        pinned: false,
        xwayland: false,
        hidden: false,
        group: [],
        swallowing: null,
        tags: [],
        focus_history: 0,
        initial_app: "example-editor",
        xdg_tag: null,
        xdg_description: null,
        tearing_hint: false,
        visible: true,
        stable_id: "1",
        initial_title: "Editor",
      },
    },
    workspaces: {
      "1": { layout: "dwindle", persistent: true, last_window: "1" },
    },
    options: [
      { name: "animations:enabled", type: "bool", bool: true, int: null },
    ],
  },
  omarchy: {
    menus: [{ id: "root", name: "Menu", aliases: [] }],
    panels: [{ id: "power", name: "Power" }],
    targets: [
      {
        name: "bar",
        functions: [{ name: "toggle", arguments: [], returns: "void" }],
      },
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
    ],
  },
};

/** Events sent in turn while the page is open. */
export const hyprlandEvents: readonly Plain<HyprlandEvent>[] = [
  { data: "demo-workspace-ready" },
  { data: "demo-focus-changed" },
];
