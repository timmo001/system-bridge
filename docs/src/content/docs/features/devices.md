---
title: Bluetooth, displays and cameras
description: Connect paired devices, adjust a monitor's brightness and power, or set up a webcam and take a picture.
search:
  keywords:
    - BlueZ
    - brightness
    - DDC/CI
    - ddcutil
    - DPMS
    - webcam
    - V4L2
    - DISPLAY_CONTROL
    - CAMERA_CONTROL
    - CAMERA_CAPTURE
---

## Bluetooth

Open **Bluetooth** in the [web client](/using/web-client) to connect, disconnect or forget a paired device, or turn Bluetooth on or off. Pair new devices on the computer itself, as pairing usually needs a code confirmed on both devices.

| Action | Linux | Windows |
| --- | --- | --- |
| Connect or disconnect a device | Yes | No |
| Forget a device | Yes | Yes |
| Turn Bluetooth on or off | Yes | No |

Linux uses BlueZ. Turning Bluetooth on or off affects every adapter. macOS isn't supported yet.

The [Bluetooth data](/api/data/devices#bluetooth) shows whether Bluetooth is on and each paired device's address. Use that address with the [Bluetooth CLI](/using/cli/devices#bluetooth), [Bluetooth events](/api/websocket/devices#bluetooth-control) or [MCP Bluetooth tools](/api/mcp/devices#system_bridge_bluetooth_connect).

## Displays

Change the brightness or turn a monitor off and on from **Displays** in the web client or the [Home Assistant dashboard](/using/home-assistant#dashboard). The [display data](/api/data/devices#displays) shows each display's brightness and power state. Use its ID with the [display CLI](/using/cli/devices#displays), [`DISPLAY_CONTROL`](/api/websocket/devices#display-control) or the [MCP display tool](/api/mcp/devices#system_bridge_display_control).

- **External monitors** use DDC/CI. Most monitors support it, but you may need to turn it on in the monitor's own menu. Linux needs [ddcutil](https://www.ddcutil.com/) and access to `/dev/i2c-*`, usually through the `i2c` group. Windows uses the monitor's driver.
- **Built-in laptop panels** use their backlight for brightness. On Linux, System Bridge sets it through logind, so it needs to run in an active login session or as the user of that session.
- **On Hyprland**, System Bridge uses DPMS to turn displays without DDC/CI on and off, including built-in panels. DPMS only has `on` and `off`, so `standby` and `suspend` turn the display off.

Outside Hyprland, monitors that don't answer DDC/CI report `null` for unsupported controls. Trying to use one returns an error. macOS isn't supported yet.

## Cameras

On Linux, open **Cameras** in the web client to adjust a webcam's brightness, zoom, pan or autofocus. System Bridge uses V4L2, so you can change controls even while another app is using the camera. The [camera data](/api/data/devices#cameras) lists each camera's controls, ranges and options. [Home Assistant](/using/home-assistant#binary-sensors) can tell you when a camera is in use.

To take and download a picture, turn on **Take pictures** (`cameras.capture`) on **Cameras**. This also lets [other clients with a key](/features/remote-control#security) take pictures. Capture needs ffmpeg. To share a camera another app is streaming from through PipeWire, install GStreamer's PipeWire plugin too.

Choose the camera's current size or another size it supports. If another app is streaming through PipeWire, the picture always uses that app's size.

From the terminal, use the [camera commands](/using/cli/devices#cameras) to set a control or save a picture as a JPEG. From your own code, use [camera control](/api/websocket/devices#camera-control) or [camera capture](/api/websocket/devices#camera-capture). MCP has tools to [set a control](/api/mcp/devices#system_bridge_camera_control) and [take a picture](/api/mcp/devices#system_bridge_camera_capture).
