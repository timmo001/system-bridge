---
title: Omarchy
description: Install the bar plugin, check live readings and control System Bridge from the Omarchy panel.
search:
  keywords:
    - Quattro
    - bar widget
    - plugin
    - panel
    - omarchy-shell
    - timmo.system-bridge
    - toggleView
    - primaryOnly
    - primaryOutput
---

The System Bridge plugin shows CPU and memory usage in the Omarchy bar. Select
the widget to open a panel with an overview and a view for each [data module](/features/monitoring#what-it-reports).

## Requirements

- Omarchy Quattro
- [System Bridge installed](/install/linux) with `system-bridge` on `PATH`,
  in a version with the `client audio`, `client bluetooth`, `client command`,
  `client desktop`, `client discord`, `client display`, `client hyprland`,
  `client media`, `client open --path` and `client quit --yes`
  [CLI commands](/using/cli)
- A [running local System Bridge service](/running/linux#systemd)

## Install

Review the plugin repository, then add it:

```bash
omarchy plugin add https://github.com/timmo001/omarchy-system-bridge.git
```

Accept the prompt to enable the plugin. For an unattended install from a
repository you already trust:

```bash
omarchy plugin add https://github.com/timmo001/omarchy-system-bridge.git --enable --yes
```

## Use

The panel starts on the overview: CPU, memory, GPU, CPU temperature and battery
meters, storage, network traffic, what's playing, and a row for each module.

Select a reading or module to open its view. Each view links to the matching
part of the [web client](/using/web-client#modules) for settings such as commands,
disk mounts, media directories or Discord. You can use these controls in the panel:

- **Audio**: change the volume or mute the default input or output, or choose a different default.
- **Bluetooth**: select a paired device to connect or disconnect it.
- **Desktop**: focus a window or workspace, change keyboard layout or reload Hyprland's config. You can also centre, group or split the focused window or cycle to the next or previous one.
- **Discord**: mute, deafen or leave a call.
- **Displays**: adjust brightness on supported displays.
- **Media**: go to the previous or next track, play or pause.
- **System**: select a [saved command](/features/commands) to run it.

With a version of System Bridge that has the [services](/features/services)
module, the overview lists what's busy, providers that can't be read and items
that failed, and the Services view shows each item under its own heading with
its health, summary, times, stats, notes and lists. Selecting one of its actions
runs it, and the result shows under the item. An action with a question shows
the question first and runs when you select it again. While anything is busy,
the bar widget shows an hourglass, and it turns yellow for a warning or red for
an item that failed or is missing.

Type to filter the rows, use Up and Down to move through them, and press Enter
to select one. Backspace or the back button returns to the overview, and Escape
clears the filter or closes the panel.

The header has two buttons. One opens the current view in the web client. The
other [quits System Bridge straight away](/using/desktop#confirmation), or starts
it if it isn't running.

Change System Bridge settings in the [web client](/using/web-client#settings).

The plugin exposes the `timmo.system-bridge` shell IPC target. `toggle` opens
or closes the panel, and `toggleView` does the same on one module's view, such
as `services`:

```bash
omarchy-shell timmo.system-bridge toggle
omarchy-shell timmo.system-bridge toggleView services
```

## Settings

- `primaryOnly`: show the widget only on the selected output
- `primaryOutput`: optional output name used when `primaryOnly` is enabled;
  the first available output is used when this is empty or unavailable

## Update and remove

Review and apply the next fast-forward update:

```bash
omarchy plugin update timmo.system-bridge
```

Remove the plugin and its shell entry:

```bash
omarchy plugin remove timmo.system-bridge
```

## Security

Omarchy plugins run as unsandboxed code inside `omarchy-shell`. Review the
source before installing it.

This plugin starts [`system-bridge client data watch`](/using/cli/data#watch-modules)
and reads System Bridge's local settings and [owner key](/keys#the-owner-key)
through that client. Its buttons run
`system-bridge client` commands to open the web client, control the desktop,
media, Discord and displays, run your allowlisted commands and services
actions, and quit or start System Bridge. It checks once with
`system-bridge client data list --json` whether the installed System Bridge has
the services module before watching it.
