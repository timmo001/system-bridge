---
title: Monitoring
description: See what your computer reports, watch live readings and export their history.
search:
  keywords:
    - data modules
    - CPU
    - memory
    - GPUs
    - sensors
    - battery
    - disks
    - networks
    - history
    - data watch
    - GET_DATA
    - DATA_UPDATE
    - GET_HISTORY
---

System Bridge groups readings from your computer into data modules. The web client, Home Assistant, the CLI and your own code all read from the same modules.

## What it reports

| Module | What's in it |
| --- | --- |
| [System](/api/data/system#system) | Hostname, platform, uptime, signed-in users, versions, failed systemd units and which apps are using the camera or microphone. |
| [Processes](/api/data/system#processes) | Running processes and how much CPU and memory they use. |
| [Services](/api/data/system#services) | Health, progress and actions for services, timers and checks from your [providers](/features/services). |
| [CPU](/api/data/hardware#cpu) | Usage, frequency, temperature, power and each core's load. |
| [Memory](/api/data/hardware#memory) | Physical memory and swap. |
| [GPUs](/api/data/hardware#gpus) | Load, memory, clock speeds, temperature and power for each GPU. |
| [Sensors](/api/data/hardware#sensors) | Temperatures and fan speeds. |
| [Battery](/api/data/hardware#battery) | Charge, whether it's charging and time remaining. |
| [Disks](/api/data/hardware#disks) | Partitions, used and free space, and read and write activity. |
| [Networks](/api/data/hardware#networks) | Interfaces, addresses, traffic and connections. |
| [Bluetooth](/api/data/devices#bluetooth) | Paired devices and whether they're connected. |
| [Cameras](/api/data/devices#cameras) | Webcams and their settings, such as brightness, zoom and focus (Linux). |
| [Displays](/api/data/devices#displays) | Resolution, position, refresh rate, brightness and power state of each display. |
| [Desktop](/api/data/desktop#desktop) | Open windows, workspaces and the current keyboard layout. |
| [Audio](/api/data/media#audio) | Input and output devices, their volume, whether they're muted and which are the defaults. |
| [Media](/api/data/media#media) | What's playing and how far through it you are. |
| [Discord](/api/data/media#discord) | Your voice settings and call, once you've [set up Discord](/features/discord). |

System Bridge updates most modules about once a minute. Discord sends changes as they happen. Select a module above to see its fields in the [data reference](/api/data).

## In the web client

The [web client](/using/web-client) has a page for each module.

- The **Overview** shows gauges for CPU, memory, GPU, CPU temperature and battery, graphs of CPU, memory and network use, storage, and what's playing. Select a card to open its module.
- Graphs use up to 24 hours of readings from the backend. You can [export the readings](/using/web-client#exporting-history) as CSV or JSON.
- Processes and network connections are in tables you can search, sort and page through. The search, sort and page are kept in the address, so a reload or a shared link shows the same rows.
- Select **JSON** at the top of a module's page to see its raw data, as an app or script would get it.

### Choosing which disks to show

The Disks module always reports your primary mounts. Bind mounts, such as btrfs subvolumes, and squashfs mounts, such as snaps, are left out unless you pick them. On the **Disks** page, under **Disk mounts**, tick the mounts you want reported. Each change saves straight away.

## In Home Assistant

The [Home Assistant integration](/using/home-assistant) turns readings such as CPU usage, memory used, disk space and battery level into sensors. Use them in dashboards, history graphs and automations, for example to notify you when a disk is nearly full.

## From the terminal

Use the [data CLI](/using/cli/data#data) to print a module's current data as JSON, [watch for updates](/using/cli/data#watch-modules) or [export history](/using/cli/data#export-history). To pick out one reading, pipe the JSON to `jq`. For example, to see the percentage of memory in use:

```bash title="Terminal"
system-bridge client data run --module memory | jq '.virtual.percent'
```

## From your own code

- Fetch a module over HTTP from [`/api/data/{module}`](/api/data).
- Get a module, subscribe to updates or request history over the [WebSocket](/api/websocket/data).
- Let an agent read [current data](/api/mcp/data#system_bridge_get_data) or [history](/api/mcp/data#system_bridge_get_history) over MCP.
