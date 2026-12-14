---
title: Desktop
description: Manage windows, workspaces and keyboard layouts, control Hyprland and open Omarchy menus and panels.
search:
  keywords:
    - DESKTOP_CLOSE_WINDOW
    - DESKTOP_WINDOW_CLOSED
    - DESKTOP_FOCUS_WINDOW
    - DESKTOP_WINDOW_FOCUSED
    - DESKTOP_FOCUS_WORKSPACE
    - DESKTOP_WORKSPACE_FOCUSED
    - DESKTOP_SET_KEYBOARD_LAYOUT
    - DESKTOP_KEYBOARD_LAYOUT_SET
    - DESKTOP_SET_WINDOW_STATE
    - DESKTOP_WINDOW_STATE_SET
    - HYPRLAND_DISPATCH
    - HYPRLAND_DISPATCHED
    - HYPRLAND_DISPATCH_RAW
    - HYPRLAND_RAW_DISPATCHED
    - HYPRLAND_EVAL
    - HYPRLAND_EVALUATED
    - HYPRLAND_EXEC
    - HYPRLAND_EXECUTED
    - HYPRLAND_GET_CURSOR_POSITION
    - HYPRLAND_CURSOR_POSITION
    - HYPRLAND_GET_LOG
    - HYPRLAND_LOG
    - HYPRLAND_GET_OPTION
    - HYPRLAND_OPTION
    - HYPRLAND_KILL_WINDOW
    - HYPRLAND_WINDOW_KILLED
    - HYPRLAND_MOVE_CURSOR
    - HYPRLAND_CURSOR_MOVED
    - HYPRLAND_MOVE_WINDOW
    - HYPRLAND_WINDOW_MOVED
    - HYPRLAND_MOVE_WORKSPACE
    - HYPRLAND_WORKSPACE_MOVED
    - HYPRLAND_RELOAD_CONFIG
    - HYPRLAND_CONFIG_RELOADED
    - HYPRLAND_RENAME_WORKSPACE
    - HYPRLAND_WORKSPACE_RENAMED
    - HYPRLAND_RUN_GLOBAL_SHORTCUT
    - HYPRLAND_GLOBAL_SHORTCUT_RUN
    - HYPRLAND_SEND_EVENT
    - HYPRLAND_EVENT_SENT
    - HYPRLAND_SET_OPTION
    - HYPRLAND_OPTION_SET
    - HYPRLAND_SET_SUBMAP
    - HYPRLAND_SUBMAP_SET
    - HYPRLAND_SET_WINDOW
    - HYPRLAND_WINDOW_SET
    - UPDATE_SETTINGS
    - OMARCHY_MENU
    - OMARCHY_MENU_CHANGED
    - OMARCHY_PANEL
    - OMARCHY_PANEL_CHANGED
---

Control windows, workspaces and the keyboard layout over the [WebSocket](/api/websocket). The [`desktop` module](/api/data/desktop#desktop) lists their IDs and layouts, along with Hyprland shortcuts and Omarchy menus and panels.

## Desktop control

Use the window or workspace `id` from the desktop data. See [Desktop](/features/desktop) for what each desktop supports.

| Event | Data | Response |
| --- | --- | --- |
| `DESKTOP_CLOSE_WINDOW` | `id` | `DESKTOP_WINDOW_CLOSED` |
| `DESKTOP_FOCUS_WINDOW` | `id` | `DESKTOP_WINDOW_FOCUSED` |
| `DESKTOP_FOCUS_WORKSPACE` | `id` | `DESKTOP_WORKSPACE_FOCUSED` |
| `DESKTOP_SET_KEYBOARD_LAYOUT` | `layout`, one of the keyboard's `layouts` | `DESKTOP_KEYBOARD_LAYOUT_SET` |
| `DESKTOP_SET_WINDOW_STATE` | `id`, and any of `fullscreen`, `maximised` and `minimised` as `true` or `false` | `DESKTOP_WINDOW_STATE_SET` |

Closing a window asks it to close, as its close button does, so an app may ask to save first.

```json title="Request"
{
    "id": "abc123",
    "event": "DESKTOP_SET_WINDOW_STATE",
    "data": {
        "id": "0x555dbf21c9e0",
        "fullscreen": true
    }
}
```

The desktop module updates straight after. An unknown window, workspace or layout gets an `ERROR` with the subtype `BAD_REQUEST`. An action the desktop doesn't support gets `INVALID_ACTION`.

## Hyprland control

On Hyprland you can also move and resize windows, move workspaces between displays, run dispatchers and shortcuts, change options and send [custom events](/api/websocket/data#hyprland-events). On other desktops these events get an `ERROR` with the subtype `INVALID_ACTION`.

| Event | Data | Response |
| --- | --- | --- |
| `HYPRLAND_DISPATCH` | `dispatcher`, a `direction` for `move_focus` and `swap_window`, and optionally the `id` of a window to run it on | `HYPRLAND_DISPATCHED` |
| `HYPRLAND_DISPATCH_RAW` | `dispatch`, written in Lua | `HYPRLAND_RAW_DISPATCHED` |
| `HYPRLAND_EVAL` | `code`, one line of Lua | `HYPRLAND_EVALUATED` |
| `HYPRLAND_EXEC` | `command` | `HYPRLAND_EXECUTED` |
| `HYPRLAND_GET_CURSOR_POSITION` | None | `HYPRLAND_CURSOR_POSITION`, with `x` and `y` |
| `HYPRLAND_GET_LOG` | None | `HYPRLAND_LOG`, with `lines`, oldest first |
| `HYPRLAND_GET_OPTION` | `name`, any option | `HYPRLAND_OPTION`, with the option's value |
| `HYPRLAND_KILL_WINDOW` | `id` | `HYPRLAND_WINDOW_KILLED` |
| `HYPRLAND_MOVE_CURSOR` | `x` and `y`, in pixels across every display | `HYPRLAND_CURSOR_MOVED` |
| `HYPRLAND_MOVE_WINDOW` | `id`, and the `workspace` to move it to | `HYPRLAND_WINDOW_MOVED` |
| `HYPRLAND_MOVE_WORKSPACE` | Workspace `id` and the `display` to move it to, from the [`displays` module](/api/data/devices#displays) | `HYPRLAND_WORKSPACE_MOVED` |
| `HYPRLAND_RELOAD_CONFIG` | None | `HYPRLAND_CONFIG_RELOADED` |
| `HYPRLAND_RENAME_WORKSPACE` | Workspace `id` and its new `name`, or omit `name` for the default | `HYPRLAND_WORKSPACE_RENAMED` |
| `HYPRLAND_RUN_GLOBAL_SHORTCUT` | `name` from `hyprland.global_shortcuts` in the desktop data | `HYPRLAND_GLOBAL_SHORTCUT_RUN` |
| `HYPRLAND_SEND_EVENT` | `name`, the event's text | `HYPRLAND_EVENT_SENT` |
| `HYPRLAND_SET_OPTION` | `name`, any option, and its `value` | `HYPRLAND_OPTION_SET` |
| `HYPRLAND_SET_SUBMAP` | `name` of a submap from `hyprland.binds` in the desktop data, or omit it for the default | `HYPRLAND_SUBMAP_SET` |
| `HYPRLAND_SET_WINDOW` | `id`, and any of `floating` and `pinned` as `true` or `false`, `x` and `y`, and `width` and `height` | `HYPRLAND_WINDOW_SET` |

Moving a window leaves the focus where it is. Hyprland only pins floating windows, so pinning a tiled window floats it first, and tiling a pinned window unpins it.

Send `x` and `y` together to place the window's top-left corner in pixels across all displays. Send `width` and `height` together to resize it. Hyprland only places floating windows exactly, so float the window in the same request.

Unlike `DESKTOP_CLOSE_WINDOW`, killing a window ends its app without asking, so anything unsaved is lost. Only the global shortcuts apps have registered and the dispatchers below can run unless you [allow Hyprland to run code](/api/websocket/desktop#running-code).

```json title="Request"
{
    "id": "abc123",
    "event": "HYPRLAND_RUN_GLOBAL_SHORTCUT",
    "data": {
        "name": "omarchy:panel.omarchy.clock"
    }
}
```

### Dispatchers

The dispatchers act on the focused window, as their binds would. With an `id`, Hyprland focuses that window first:

| Dispatcher | Effect |
| --- | --- |
| `center_window` | Centre the window. Floating windows only. |
| `cycle_next_window` | Focus the next window on the workspace. |
| `cycle_previous_window` | Focus the previous window on the workspace. |
| `group_next` | Show the next window in the window's group. |
| `group_previous` | Show the previous window in the window's group. |
| `lock_group` | Lock the window's group, so windows can't be moved in or out. |
| `lock_groups` | Lock every group. |
| `move_focus` | Move the focus to the window in a `direction`. |
| `swap_window` | Swap the window with the one in a `direction`. |
| `toggle_group` | Turn the window into a group, or break up its group. |
| `toggle_split` | Switch the split the window is in between horizontal and vertical, in the dwindle layout. |
| `unlock_group` | Unlock the window's group. |
| `unlock_groups` | Unlock every group. |

The direction is `down`, `left`, `right` or `up`. When Hyprland refuses, such as centring a tiled window, you get an `ERROR` with its reason.

```json title="Request"
{
    "id": "abc123",
    "event": "HYPRLAND_DISPATCH",
    "data": {
        "dispatcher": "move_focus",
        "direction": "left"
    }
}
```

### Options

Option names take dots or colons, such as `general.col.active_border` or `general:layout`. An unknown option gets an `ERROR` with the subtype `BAD_REQUEST`.

`HYPRLAND_OPTION` returns the option's `name` and `type`. `set` tells you whether the config sets it or leaves the default. The value is in `bool`, `int`, `float`, `vec2` (two numbers) or `string` (for `string`, `css`, `gradient` and `custom` options).

```json title="Request"
{
    "id": "abc123",
    "event": "HYPRLAND_GET_OPTION",
    "data": { "name": "general.col.active_border" }
}
```

```json title="Response"
{
    "id": "abc123",
    "type": "HYPRLAND_OPTION",
    "subtype": "NONE",
    "data": {
        "name": "general.col.active_border",
        "type": "gradient",
        "set": true,
        "bool": null,
        "int": null,
        "vec2": [],
        "float": null,
        "string": "66cccccc 0deg"
    }
}
```

`HYPRLAND_SET_OPTION` reads the option's type first. Send a `value` to match. The change lasts until Hyprland reloads its config.

| Type | Value |
| --- | --- |
| `bool` | `true` or `false` |
| `int` | A whole number |
| `float` | Any number |
| `string` | Text |
| `vec2` | Two numbers, as `"5 10"` or `[5, 10]` |
| `css` | Up to four whole numbers, such as `"5 10"` |
| `gradient` | Colours and an optional angle, as `HYPRLAND_OPTION` reports them, such as `"ff33ccff 00ff99ee 45deg"` |

The [`desktop` module](/api/data/desktop#desktop) reports these options in `hyprland.options` as they change: `animations.enabled`, `decoration.blur.enabled`, `decoration.dim_inactive`, `decoration.rounding`, `decoration.shadow.enabled`, `general.border_size`, `general.gaps_in`, `general.gaps_out`, `input.touchpad.natural_scroll` and `misc.vrr`. For the numeric options in this list, use whole numbers of 0 or more.

```json title="Request"
{
    "id": "abc123",
    "event": "HYPRLAND_SET_OPTION",
    "data": {
        "name": "animations.enabled",
        "value": false
    }
}
```

### Running code

These events can do anything you can, so they only run with `desktop.hyprlandCode` on. It's off by default, in which case they get an `ERROR` with the subtype `INVALID_ACTION`. Turn on **Run commands, dispatches and Lua through Hyprland** on the web client's **Desktop** page, or use [`UPDATE_SETTINGS`](/api/websocket/settings#update-settings).

- `HYPRLAND_EXEC` runs a command in Hyprland's environment, as a bind to `exec` would.
- `HYPRLAND_DISPATCH_RAW` runs any dispatch, written in Lua, such as `hl.dsp.focus({ workspace = "2" })`.
- `HYPRLAND_EVAL` runs one line of Lua. Hyprland only replies whether it ran, not what it returned.

```json title="Request"
{
    "id": "abc123",
    "event": "HYPRLAND_EVAL",
    "data": { "code": "hl.notification.create({ text = \"Hi\" })" }
}
```

## Omarchy control

While the Omarchy shell runs, open, close or toggle its menu and the panels of its plugins. Otherwise these events get an `ERROR` with the subtype `INVALID_ACTION`.

| Event | Data | Response |
| --- | --- | --- |
| `OMARCHY_MENU` | `action`, and the `id` of a menu to open or toggle | `OMARCHY_MENU_CHANGED` |
| `OMARCHY_PANEL` | `action` and the `id` of a panel | `OMARCHY_PANEL_CHANGED` |

The action is `open`, `close` or `toggle`. Get the IDs from `omarchy` in the [`desktop` module](/api/data/desktop#desktop). A menu also opens by one of its `aliases`, so `capture` opens `trigger.capture`. An unknown ID gets an `ERROR` with the subtype `BAD_REQUEST`.

```json title="Request"
{
    "id": "abc123",
    "event": "OMARCHY_PANEL",
    "data": {
        "action": "toggle",
        "id": "omarchy.audio"
    }
}
```
