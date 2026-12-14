---
title: Devices
description: Connect Bluetooth devices, adjust webcams, take pictures and change display brightness or power.
search:
  keywords:
    - BLUETOOTH_CONNECT
    - BLUETOOTH_CONNECTED
    - BLUETOOTH_DISCONNECT
    - BLUETOOTH_DISCONNECTED
    - BLUETOOTH_FORGET
    - BLUETOOTH_FORGOTTEN
    - BLUETOOTH_SET_POWER
    - BLUETOOTH_POWER_SET
    - CAMERA_CONTROL
    - CAMERA_CONTROLLED
    - CAMERA_CAPTURE
    - CAMERA_CAPTURED
    - UPDATE_SETTINGS
    - DISPLAY_CONTROL
    - DISPLAY_CONTROLLED
    - brightness
    - webcam
---

Control Bluetooth devices, cameras and displays over the [WebSocket](/api/websocket). Get their addresses and IDs from the [device modules](/api/data/devices).

## Bluetooth control

Connect, disconnect or forget a paired device, or turn Bluetooth on or off. Use the device's `address` from the [`bluetooth` module](/api/data/devices#bluetooth). See [Bluetooth](/features/devices#bluetooth) for what each platform supports.

| Event | Data | Response |
| --- | --- | --- |
| `BLUETOOTH_CONNECT` | `address` | `BLUETOOTH_CONNECTED` |
| `BLUETOOTH_DISCONNECT` | `address` | `BLUETOOTH_DISCONNECTED` |
| `BLUETOOTH_FORGET` | `address` | `BLUETOOTH_FORGOTTEN` |
| `BLUETOOTH_SET_POWER` | `powered`, `true` or `false` | `BLUETOOTH_POWER_SET` |

Forgetting a device unpairs it, so you need to pair it again before it can connect.

```json title="Request"
{
    "id": "abc123",
    "event": "BLUETOOTH_CONNECT",
    "data": {
        "address": "80:C3:BA:7B:93:4E"
    }
}
```

The response comes once the device has connected, which can take up to 30 seconds. The Bluetooth module updates straight after. An unknown address gets an `ERROR` with the subtype `BAD_REQUEST`. An action the platform doesn't support gets `INVALID_ACTION`.

## Camera control

On Linux, send `CAMERA_CONTROL` to set one of a webcam's controls, such as brightness, zoom or autofocus. It works while another app is using the camera.

- `id` (required): The camera's `id` from the [`cameras` module](/api/data/devices#cameras).
- `control` (required): The control's `id` from that camera's `controls`.
- `value` (required): A whole number between `minimum` and `maximum` in increments of `step`. For a boolean, use `0` or `1`. For a menu, use the `value` of one of its `options`.

```json title="Request"
{
    "id": "abc123",
    "event": "CAMERA_CONTROL",
    "data": {
        "id": "usb-Insta360_Insta360_Link_2C-video-index0",
        "control": "zoom_absolute",
        "value": 200
    }
}
```

The response type is `CAMERA_CONTROLLED`, and the cameras module updates straight after. An unknown camera or control, a read-only control or an invalid value gets an `ERROR` with the subtype `BAD_REQUEST`. If another control sets the value automatically, turn that off first. For example, turn off autofocus before setting the focus.

## Camera capture

On Linux, send `CAMERA_CAPTURE` to take a picture with a webcam. Check the [camera requirements](/features/devices#cameras) first. A camera can see the room it's in, so `cameras.capture` is off by default. Turn it on with [`UPDATE_SETTINGS`](/api/websocket/settings#update-settings) or the request gets an `ERROR` with the subtype `INVALID_ACTION`.

- `id` (required): The camera's `id` from the [`cameras` module](/api/data/devices#cameras).
- `width` and `height` (optional): One of the camera's `sizes`. Without them, the picture uses the camera's current size.

```json title="Request"
{
    "id": "abc123",
    "event": "CAMERA_CAPTURE",
    "data": {
        "id": "usb-Insta360_Insta360_Link_2C-video-index0",
        "width": 1920,
        "height": 1080
    }
}
```

The response type is `CAMERA_CAPTURED`, with the picture as a base64 JPEG:

```json title="Response"
{
    "id": "abc123",
    "type": "CAMERA_CAPTURED",
    "subtype": "NONE",
    "data": {
        "id": "usb-Insta360_Insta360_Link_2C-video-index0",
        "content_type": "image/jpeg",
        "image": "/9j/4AAQSkZJRgABAQ..."
    },
    "message": "Picture taken"
}
```

If the camera is idle, System Bridge starts it for the picture and stops it again. This takes a second or two. If another app streams through PipeWire, as browsers and most video call apps do, System Bridge uses that stream's size regardless of `width` and `height`. If an app has the camera open directly, you get an `ERROR` naming the app.

The cameras and [`system`](/api/data/system#system) modules update after each picture, as starting the camera shows in `camera_usage`.

## Display control

Send `DISPLAY_CONTROL` to set a display's brightness, its power state or both. See [displays](/features/devices#displays) for what's supported.

- `id` (required): The display's `id` from the [`displays` module](/api/data/devices#displays).
- `brightness` (optional): Brightness in percent, 0-100.
- `power_state` (optional): `on`, `standby`, `suspend` or `off`. External monitors only, except on Hyprland, which turns any display on or off.

```json title="Request"
{
    "id": "abc123",
    "event": "DISPLAY_CONTROL",
    "data": {
        "id": "HDMI-A-2",
        "brightness": 40
    }
}
```

The response type is `DISPLAY_CONTROLLED`, and the displays module updates straight after. A display that can't be controlled that way gets an `ERROR` with the subtype `INVALID_ACTION`.
