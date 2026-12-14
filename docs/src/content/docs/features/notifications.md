---
title: Notifications
description: Send a desktop notification and find out when someone clicks it, presses a button or dismisses it.
search:
  keywords:
    - alert
    - reminder
    - sound
    - urgency
    - buttons
    - NOTIFICATION_SENT
    - NOTIFICATION_ACTION
    - NOTIFICATION_CLOSED
    - NOTIFICATION_DISMISS
    - NOTIFICATION_PRESS
---

System Bridge uses your desktop's notification system, so messages look and behave like any other app's. Use them to tell you when a backup finishes, a door opens or it's time to take a break.

## Sending one

### In the web client

1. Open the **System** page in the [web client](/using/web-client) and scroll to **Notifications**.
2. Enter a **Title** and **Message**.
3. Optionally add:
   - **Icon**: the path to an image on that machine.
   - **Link**: a URL to open when the notification is clicked.
   - **Sound**: the path to a sound file on that machine.
   - **Urgency**: low, normal or critical. Critical notifications stay until they're dismissed. Linux only.
   - **Buttons**: up to 3, each with an ID and a label. Linux and Windows only.
4. Select **Send**. **Clear** empties the form.

### From the terminal

```bash title="Terminal"
system-bridge client notification --title "Backup finished" --message "All files were copied"
```

See the [CLI options](/using/cli/system#notification) to add an icon, play a sound or open a URL or path when clicked.

### From Home Assistant

Use the [Home Assistant integration](/using/home-assistant#notifications) to send a notification from an automation when something happens at home. See the [integration's documentation](https://www.home-assistant.io/integrations/system_bridge) for the action to use.

### From your own code or an agent

- Send [`NOTIFICATION`](/api/websocket/notifications#send-notification) over the WebSocket. You can also set a duration in milliseconds and a file or folder to open when clicked.
- Agents can use the [MCP notification tool](/api/mcp/system#system_bridge_send_notification).

## Following a notification

On **System**, look under **Notifications** for recent messages from any client. Every connected client gets a [`NOTIFICATION_SENT` event](/api/websocket/notifications#notification-events) with the ID, title, message and buttons. The same ID appears in later events, so you can follow a notification even when Home Assistant sent it and didn't get an ID back.

## Buttons, clicks and dismissing

On Linux and Windows, add buttons such as **Snooze** and **Done**. When someone presses one or clicks the notification itself, every connected client gets a [`NOTIFICATION_ACTION` event](/api/websocket/notifications#notification-events) with the notification ID and the action, so an automation can react to the answer.

On Linux, a client can [press a button remotely](/api/websocket/notifications#press-a-notification-button) or [dismiss a notification](/api/websocket/notifications#dismiss-notification) sent through System Bridge, for example once the door it was about has closed again. `NOTIFICATION_CLOSED` tells clients whether it expired or was dismissed. Windows sends no event when a notification closes.

Set `urgency` to `critical` for a notification that stays until it's dismissed, or `low` for one that matters less. How each looks is up to your notification daemon.

## What each platform supports

| | Linux | Windows |
| --- | --- | --- |
| Title and message | Yes | Yes |
| Icon | An icon name, such as `dialog-information`, or a path to an image | A path to an image |
| Duration | Shown for the time you set, if your notification daemon allows it | Short, or long from 7 seconds |
| Open a link or path when clicked | Yes | No |
| Sound | Played with `paplay` or `aplay` | Windows plays its own notification sound |
| Urgency | Yes | No |
| Buttons, and events when clicked | Yes | Yes |
| Event when closed | Yes | No |
| Event when sent | Yes | Yes |
| Dismissing | Yes | No |

On Linux, notifications need a notification daemon, which most desktops include.
