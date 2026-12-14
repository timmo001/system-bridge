# System Bridge

![System Bridge](.github/assets/banner.png)

A bridge for your systems.

> [!NOTE]
> Contributions welcome!
> Feel free to submit a PR if you have any changes, fixes or improvements.

## Features

- Supports Linux and Windows. [macOS builds](https://system-bridge.timmo.dev/install/macos) are experimental.
- Access your system information via data modules and the API/WebSocket server.
- Control your system via the API/WebSocket server.
- Integrated with [Home Assistant](https://www.home-assistant.io/integrations/system_bridge),
  with a [dashboard](https://system-bridge.timmo.dev/using/home-assistant#dashboard)
  you can install from the Marketplace
- Optional [Omarchy bar plugin](https://system-bridge.timmo.dev/using/omarchy)
- An [Android app](https://system-bridge.timmo.dev/using/android),
  from F-Droid or each release, with notifications, quick settings tiles and
  sharing

## Installation

[Install System Bridge](https://system-bridge.timmo.dev/install) and any
[optional dependencies](https://system-bridge.timmo.dev/install/optional-dependencies)
for the features you use.

- [Start System Bridge](https://system-bridge.timmo.dev/running)
- [Desktop controls and the system tray](https://system-bridge.timmo.dev/using/desktop)
- [File locations for settings, keys and logs](https://system-bridge.timmo.dev/running/configuration#file-locations)

## Development Setup

See [Building and running](https://system-bridge.timmo.dev/developing/building)
for setup with mise and pitchfork, and [Checks](https://system-bridge.timmo.dev/developing/checks)
for tests and linting.

## Packages

### [Connector](connector/python)

Allows other applications to connect to the backend. For example, in the
[Home Assistant](https://www.home-assistant.io/integrations/system_bridge)
integration.
