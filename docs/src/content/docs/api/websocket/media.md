---
title: Media and audio
description: Control playback, change Discord voice settings and adjust the volume of an app or audio device.
search:
  keywords:
    - MEDIA_CONTROL
    - MEDIA_CONTROLLED
    - DISCORD_CONTROL
    - DISCORD_CONTROLLED
    - AUDIO_CONTROL
    - AUDIO_CONTROLLED
    - playback
    - volume
    - mute
    - soundboard
---

Control a media player, Discord or the computer's audio over the [WebSocket](/api/websocket). The [media and audio modules](/api/data/media) list the players, devices and apps you can control.

## Media control

Send `MEDIA_CONTROL` with an `action`. By default it controls the player the [`media` module](/api/data/media#media) describes. To control another, set `player` to its `id` from `players`.

Available actions:

- `PLAY`, `PAUSE`, `STOP`, `NEXT`, `PREVIOUS`
- `VOLUME_UP`, `VOLUME_DOWN`: change the player's volume by 5%.
- `MUTE`: set the player's volume to 0, or restore its previous volume if it's already muted.
- `SEEK`: set `position` to the seconds from the start of the track. Check `is_seek_enabled` first.
- `SET_VOLUME`: set `volume` to 0-1.
- `SET_SHUFFLE`: set `shuffle` to `true` or `false`.
- `SET_REPEAT`: set `repeat` to `NONE`, `TRACK` or `LIST`.

On Windows, only the actions up to `MUTE` work, and you can't set `player`. System Bridge presses the media keys, so the actions reach whichever app responds to them.

```json title="Request"
{
    "id": "abc123",
    "event": "MEDIA_CONTROL",
    "data": {
        "action": "PAUSE"
    }
}
```

```json title="Seek a particular player"
{
    "id": "abc123",
    "event": "MEDIA_CONTROL",
    "data": {
        "action": "SEEK",
        "player": "vlc",
        "position": 90
    }
}
```

The response type is `MEDIA_CONTROLLED`.

## Discord control

[Set up Discord](/features/discord) first. Send `DISCORD_CONTROL` with an `action` to control channels, calls and voice settings. Get device and sound IDs from the [`discord` module](/api/data/media#discord).

Available actions:

- `JOIN_VOICE_CHANNEL`: set `channel_id` to a voice channel's ID. If you're already in a voice channel, this moves you.
- `LEAVE_VOICE_CHANNEL`
- `OPEN_TEXT_CHANNEL`: set `channel_id` to a text channel's ID to show it in Discord. Discord refuses forum channels.
- `MUTE`, `UNMUTE`, `TOGGLE_MUTE`
- `DEAFEN`, `UNDEAFEN`, `TOGGLE_DEAFEN`
- `SET_INPUT_VOLUME`: set `value` to 0-100.
- `SET_INPUT_DEVICE`: set `device_id` to a device `id` from `input.devices`.
- `SET_OUTPUT_VOLUME`: set `value` to 0-200.
- `SET_OUTPUT_DEVICE`: set `device_id` to a device `id` from `output.devices`.
- `SET_VOICE_MODE`: set `mode` to `VOICE_ACTIVITY` or `PUSH_TO_TALK`.
- `SET_VOICE_THRESHOLD`: set `value` to the voice activity sensitivity, -100 to 0 dB.
- `SET_PUSH_TO_TALK_DELAY`: set `value` to the push to talk release delay, 0-2000 milliseconds.
- `ENABLE_QOS`, `DISABLE_QOS`, `TOGGLE_QOS`
- `ENABLE_SILENCE_WARNING`, `DISABLE_SILENCE_WARNING`, `TOGGLE_SILENCE_WARNING`
- `MUTE_USER`, `UNMUTE_USER`, `TOGGLE_USER_MUTE`: set `user_id` to a user's ID. This mutes them for you only. `TOGGLE_USER_MUTE` needs the user to be in your call.
- `SET_USER_VOLUME`: set `user_id`, and set `value` to 0-200. This changes their volume for you only.
- `TOGGLE_VIDEO`: turn your camera on or off.
- `TOGGLE_SCREENSHARE`: start or stop sharing your screen. Starting opens Discord's source picker, so pick a screen or window to share.
- `PLAY_SOUND`: set `sound_id` to a sound `id` from `sounds`. You must be in a call. Discord may refuse a sound from a server other than the one you're in.

The volume values are the percentages that Discord's sliders show. In testing, Discord ignored changes to automatic sensitivity, noise suppression, echo cancellation and automatic gain control made over RPC, so you can only read those settings.

```json title="Request"
{
    "id": "abc123",
    "event": "DISCORD_CONTROL",
    "data": {
        "action": "SET_INPUT_VOLUME",
        "value": 80
    }
}
```

The response type is `DISCORD_CONTROLLED`. If Discord isn't connected, the response is an `ERROR`.

## Audio control

Send `AUDIO_CONTROL` to change the volume or mute state of an output, input or app, make an output or input the default, or move an app to another output. You can make several changes at once. See [audio](/features/media#audio) for what each platform supports.

- `id` (required): An `id` from `outputs`, `inputs` or `apps` in the [`audio` module](/api/data/media#audio).
- `volume` (optional): Volume in percent, 0-100.
- `muted` (optional): `true` to mute, `false` to unmute.
- `default` (optional): `true` to make it the default output or input.
- `output` (optional): An output's `id`, to move an app's sound to it. Linux only.

```json title="Request"
{
    "id": "abc123",
    "event": "AUDIO_CONTROL",
    "data": {
        "id": "alsa_output.pci-0000_00_1f.3.analog-stereo",
        "volume": 40,
        "muted": false
    }
}
```

The response type is `AUDIO_CONTROLLED`, and the audio module updates straight after. An unknown `id` or a change that doesn't apply to it, such as making an app the default, gets an `ERROR` with the subtype `BAD_REQUEST`. A platform that can't control audio gets `INVALID_ACTION`.
