---
title: Notifications
description: Send and dismiss desktop notifications, press their buttons and follow clicks and closures.
search:
  keywords:
    - NOTIFICATION
    - NOTIFICATION_SENT
    - NOTIFICATION_ACTION
    - NOTIFICATION_CLOSED
    - NOTIFICATION_DISMISS
    - NOTIFICATION_DISMISSED
    - NOTIFICATION_PRESS
    - NOTIFICATION_PRESSED
    - buttons
    - urgency
---

Send [desktop notifications](/features/notifications) over the [WebSocket](/api/websocket) and follow what happens to them. Use `data.id` from `NOTIFICATION_SENT` to match events, dismiss a notification or press one of its buttons.

## Send notification

Send `NOTIFICATION` with a title and message:

```json title="Request"
{
    "id": "abc123",
    "event": "NOTIFICATION",
    "data": {
        "title": "Hello",
        "message": "World"
    }
}
```

Available fields:

- `title` (required): The notification title.
- `message` (required): The notification body.
- `icon` (optional): The icon name.
- `duration` (optional): How long to show the notification, in milliseconds.
- `actionUrl` (optional): A URL to open when the notification is clicked.
- `actionPath` (optional): A file or folder path to open when the notification is clicked.
- `sound` (optional): Path to a sound file to play with the notification.
- `urgency` (optional): `low`, `normal` or `critical`. Critical notifications stay until they're dismissed. Linux only.
- `buttons` (optional): Up to 3 buttons, each with an `id` and a `label`. The `id` can't be `default`. Linux and Windows only.

The `NOTIFICATION_SENT` reply contains the data you sent, with the notification's `id` added. It's `0` where the notification can't be followed, such as on Windows.

```json title="A notification with buttons"
{
    "id": "abc123",
    "event": "NOTIFICATION",
    "data": {
        "title": "Washing machine",
        "message": "The wash has finished",
        "urgency": "critical",
        "buttons": [
            { "id": "snooze", "label": "Remind me in 10 minutes" },
            { "id": "done", "label": "Done" }
        ]
    }
}
```

## Notification events

Every connected client gets events for notifications sent through System Bridge, including ones from the CLI, the MCP server or a client that gets no ID back.

| Type | Data |
| --- | --- |
| `NOTIFICATION_SENT` | `id`, `title`, `message` and any `buttons`, each with its `id` and `label` so you can match an action to the button's label |
| `NOTIFICATION_ACTION` | `id` and `action`: the button's `id`, or `default` when the notification itself was clicked. Linux and Windows only |
| `NOTIFICATION_CLOSED` | `id` and `reason`: `expired`, `dismissed` (by you) or `closed` (with `NOTIFICATION_DISMISS`). Linux only |

These events have the top-level `id` `system`. The sender gets both the `NOTIFICATION_SENT` event and a `NOTIFICATION_SENT` reply with the request's `id`.

## Dismiss notification

Send `NOTIFICATION_DISMISS` with the notification's `id` to close it. The response type is `NOTIFICATION_DISMISSED`. Linux only, and only for notifications System Bridge sent.

```json title="Request"
{
    "id": "abc123",
    "event": "NOTIFICATION_DISMISS",
    "data": {
        "id": 47
    }
}
```

## Press a notification button

Send `NOTIFICATION_PRESS` with the notification's `id` and set `action` to the button's `id`. This lets you press a button from another device, as the [Android app](/using/android) does for a pushed notification.

Every client gets the same `NOTIFICATION_ACTION` as if you pressed the button on the computer, even after the notification has timed out there. If it's still open, it closes. The response type is `NOTIFICATION_PRESSED`. Linux only, and only for notifications System Bridge sent.

```json title="Request"
{
    "id": "abc123",
    "event": "NOTIFICATION_PRESS",
    "data": {
        "id": 47,
        "action": "snooze"
    }
}
```
