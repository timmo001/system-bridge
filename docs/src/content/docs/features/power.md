---
title: Power and processes
description: Lock or shut down your computer, switch power profiles, keep it awake or stop a running process.
search:
  keywords:
    - sleep
    - hibernate
    - log out
    - restart
    - shutdown
    - keep awake
    - power-profiles-daemon
    - SYSTEM_SET_POWER_PROFILE
    - SYSTEM_SET_KEEP_AWAKE
    - PROCESS_KILL
---

Use [Home Assistant actions](/using/home-assistant#actions) or the [power events](/api/websocket/power#power-control) to sleep, hibernate, lock, log out, restart or shut down the computer. For example, lock it when you leave home. An agent can also [lock it over MCP](/api/mcp/system#system_bridge_lock). System Bridge acts straight away without asking for confirmation. See [remote control security](/features/remote-control#security).

| Action | Linux | Windows |
| --- | --- | --- |
| Sleep | `systemctl suspend` | Sleeps, turning hibernation off first so it doesn't hibernate instead |
| Hibernate | `systemctl hibernate` | Hibernates, turning hibernation on first |
| Lock | `loginctl lock-session` | Locks the workstation |
| Log out | Ends your login session | `shutdown /l` |
| Restart | `systemctl reboot` | `shutdown /r` |
| Shut down | `systemctl poweroff` | `shutdown /s` |

On Linux, hibernating needs swap set up for it. Depending on your distribution's polkit rules, suspending or shutting down may ask for a password when System Bridge runs as a service.

## Power profiles

On Linux, choose a profile on the **Power** card on the [web client](/using/web-client)'s **System** page or in the [Home Assistant dashboard](/using/home-assistant#dashboard). This needs power-profiles-daemon, or tuned-ppd on Fedora. The usual choices are `power-saver`, `balanced` and `performance`.

The [system data](/api/data/system#system) shows the active profile (`power_profile`) and available profiles (`power_profiles`). Changes made elsewhere, such as in your desktop's power menu, appear straight away. To switch profiles from a script or an agent, use the [CLI](/using/cli/system#system), [`SYSTEM_SET_POWER_PROFILE`](/api/websocket/power#system-control) or the [MCP power profile tool](/api/mcp/system#system_bridge_set_power_profile).

## Keeping awake

On Linux, turn on **Keep awake** on the **Power** card or in Home Assistant to stop the computer locking, blanking the screen or sleeping when idle. Set a duration on the card to let it idle again after that time. The [system data](/api/data/system#system) shows whether it's on (`keep_awake`) and when it ends (`keep_awake_until`).

On Omarchy this is the bar's stay awake switch, so changing either updates both. On other desktops System Bridge holds a logind idle inhibitor, which GNOME, KDE and idle daemons such as hypridle follow.

You can also set a duration with the [CLI](/using/cli/system#system), [`SYSTEM_SET_KEEP_AWAKE`](/api/websocket/power#system-control) or the [MCP keep awake tool](/api/mcp/system#system_bridge_set_keep_awake).

## Processes

Open **Processes** in the web client and use the menu next to a process. **End** asks it to stop so it can save first. **Force end** stops it straight away, losing anything unsaved. System Bridge can only end processes its own user is allowed to stop and won't end itself.

[Home Assistant](/using/home-assistant#actions) can look up a process by ID or find processes by name. To stop one by its ID from the [process data](/api/data/system#processes), use the [CLI](/using/cli/system#processes), [`PROCESS_KILL`](/api/websocket/power#process-control) or the [MCP process tool](/api/mcp/system#system_bridge_kill_process).
