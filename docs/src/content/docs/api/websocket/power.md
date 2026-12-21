---
title: Power and processes
description: Change the power state or profile, keep the computer awake, end a process or stop System Bridge.
search:
  keywords:
    - SYSTEM_SET_POWER_PROFILE
    - SYSTEM_POWER_PROFILE_SET
    - SYSTEM_SET_KEEP_AWAKE
    - SYSTEM_KEEP_AWAKE_SET
    - POWER_HIBERNATE
    - POWER_HIBERNATING
    - POWER_LOCK
    - POWER_LOCKING
    - POWER_LOGOUT
    - POWER_LOGGINGOUT
    - POWER_RESTART
    - POWER_RESTARTING
    - POWER_SHUTDOWN
    - POWER_SHUTTINGDOWN
    - POWER_SLEEP
    - POWER_SLEEPING
    - POWER_STATE_CHANGED
    - PROCESS_KILL
    - PROCESS_KILLED
    - EXIT_APPLICATION
    - keep awake
    - resume
---

Change how the computer uses power, end a process or stop the backend over the [WebSocket](/api/websocket). Get power profiles from the [`system` module](/api/data/system#system) and process IDs from [`processes`](/api/data/system#processes).

## System control

On Linux, switch the [power profile](/features/power#power-profiles) or [keep the computer awake](/features/power#keeping-awake):

| Event | Data | Response |
| --- | --- | --- |
| `SYSTEM_SET_POWER_PROFILE` | `profile`, one of the system's `power_profiles` | `SYSTEM_POWER_PROFILE_SET` |
| `SYSTEM_SET_KEEP_AWAKE` | `enabled`, `true` or `false`, and optionally `duration` in seconds | `SYSTEM_KEEP_AWAKE_SET` |

Set `duration` to let the computer idle again after that many seconds. Without it, the logind idle inhibitor on desktops other than Omarchy lasts until you set `enabled` to `false` or System Bridge stops.

```json title="Request"
{
    "id": "abc123",
    "event": "SYSTEM_SET_POWER_PROFILE",
    "data": {
        "profile": "performance"
    }
}
```

The system module updates straight after. A profile that isn't in `power_profiles` gets an `ERROR`.

## Power control

Send one of these events with empty `data` to change the computer's power state:

| Event | Response |
| --- | --- |
| `POWER_HIBERNATE` | `POWER_HIBERNATING` |
| `POWER_LOCK` | `POWER_LOCKING` |
| `POWER_LOGOUT` | `POWER_LOGGINGOUT` |
| `POWER_RESTART` | `POWER_RESTARTING` |
| `POWER_SHUTDOWN` | `POWER_SHUTTINGDOWN` |
| `POWER_SLEEP` | `POWER_SLEEPING` |

```json title="Request"
{
    "id": "abc123",
    "event": "POWER_SLEEP",
    "data": {}
}
```

### Power state changes

Every connected client gets a `POWER_STATE_CHANGED` message with the `id` `system` just before the system sleeps or shuts down, and again when it wakes, whatever started it. `data.state` is one of:

| State | When |
| --- | --- |
| `sleeping` | Before sleep or hibernate |
| `shutting_down` | Before power off or restart. Linux only; elsewhere the connection just closes |
| `resumed` | After waking |

```json title="Response"
{
    "id": "system",
    "type": "POWER_STATE_CHANGED",
    "subtype": "NONE",
    "data": {
        "state": "sleeping"
    }
}
```

On waking, System Bridge announces itself over mDNS again, so clients that discover it, such as Home Assistant, hear it's back.

The [TypeScript connector](/api/connectors) exposes these messages as the `powerStateChanges` stream. The Python connector passes them to `listen()`'s `power_state_callback`.

## Process control

Send `PROCESS_KILL` to ask a process to stop, as closing it would.

- `id` (required): The process's `id` from the [`processes` module](/api/data/system#processes).
- `force` (optional): `true` to end it straight away, losing anything unsaved.

```json title="Request"
{
    "id": "abc123",
    "event": "PROCESS_KILL",
    "data": {
        "id": 12345
    }
}
```

The response type is `PROCESS_KILLED`, and the processes module updates straight after. A process that doesn't exist, or System Bridge itself, gets an `ERROR` with the subtype `BAD_REQUEST`. If the backend's user isn't allowed to end the process, the `ERROR` gives the system's reason.

## Exit application

Send `EXIT_APPLICATION` with empty `data` to stop the System Bridge backend. It's only accepted from the computer itself: from another computer it gets an `ERROR` with the subtype `BAD_REQUEST`.

```json title="Request"
{
    "id": "abc123",
    "event": "EXIT_APPLICATION",
    "data": {}
}
```
