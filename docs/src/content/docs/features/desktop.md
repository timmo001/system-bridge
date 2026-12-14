---
title: Desktop
description: Switch windows, workspaces and keyboard layouts, control Hyprland and open Omarchy menus and panels.
search:
  keywords:
    - Wayland
    - Hyprland
    - Omarchy
    - windows
    - workspaces
    - keyboard layout
    - dispatchers
    - DESKTOP_FOCUS_WINDOW
    - DESKTOP_FOCUS_WORKSPACE
---

Open **Desktop** in the [web client](/using/web-client) to see your windows and workspaces. Use a window's actions menu to focus, close, maximise or minimise it, or make it fullscreen. You can also switch workspaces and keyboard layouts. To see the titles of open windows, turn on **Report window titles** on this page.

| Action | Hyprland | Other Wayland desktops | Windows |
| --- | --- | --- | --- |
| Focus or close a window | Yes | Yes | Yes |
| Fullscreen | Yes | Yes | No |
| Maximise | Yes | Yes | Yes |
| Minimise | No | Yes | Yes |
| Show a workspace | Yes | Yes | No |
| Switch keyboard layout | Yes | Sway and niri | Yes |

Wayland has no standard way to read or switch keyboard layouts. System Bridge asks the compositor directly. On Sway and niri, use the xkb layout name, such as `English (UK)`, rather than its code.

The [CLI](/using/cli/desktop#desktop), [desktop events](/api/websocket/desktop#desktop-control) and [MCP desktop tools](/api/mcp/desktop) use the window and workspace IDs from the [desktop data](/api/data/desktop#desktop). In [Home Assistant](/using/home-assistant#dashboard), the Desktop view shows whether the session is locked and how long it's been idle.

## Hyprland

On Hyprland you can also float, pin, resize and move windows, move the focus, run [dispatchers](/api/websocket/desktop#dispatchers) on the focused window and trigger global shortcuts registered by apps. The **Tools** card on **Desktop** lets you read or change options, move the pointer, read the log, send custom events and reload the config.

By default, System Bridge limits dispatchers to the ones it lists. Turning on **Run commands, dispatches and Lua through Hyprland** lets [clients with a key](/features/remote-control#security) run any command, dispatch or line of Lua. See [Running code](/api/websocket/desktop#running-code).

For examples, see the [Hyprland CLI](/using/cli/desktop#hyprland), [Hyprland events and controls](/api/websocket/desktop#hyprland-control) and [MCP Hyprland tools](/api/mcp/hyprland).

## Omarchy

While the Omarchy shell is running, use **Desktop** to open, close or toggle the menu at any of its routes, or a plugin's panel. For example, open the capture menu or toggle the audio panel.

The `omarchy` section of the [desktop data](/api/data/desktop#desktop) lists the menus, panels and shell IPC targets. Use their IDs with the [CLI](/using/cli/desktop#omarchy), [Omarchy controls](/api/websocket/desktop#omarchy-control) or MCP tools for the [menu](/api/mcp/desktop#system_bridge_omarchy_menu) and [panels](/api/mcp/desktop#system_bridge_omarchy_panel). To call other IPC functions, add them as [Omarchy shell commands](/features/commands#omarchy-shell-calls).
