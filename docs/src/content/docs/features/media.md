---
title: Media and audio
description: Control playback, adjust device and app volumes, and share media folders with Home Assistant and other clients.
search:
  keywords:
    - MPRIS
    - NowPlaying
    - playback
    - volume
    - mute
    - microphone
    - speakers
    - PipeWire
    - MEDIA_CONTROL
    - AUDIO_CONTROL
    - GET_FILES
---

## What's playing

The [media module](/api/data/media#media) reports the title, artist, album, artwork, position, length, volume, shuffle and repeat of what's playing.

| Platform | Where it comes from |
| --- | --- |
| Linux | Any player that supports MPRIS, such as Spotify, VLC, mpv and most browsers. System Bridge reads them over D-Bus, so nothing needs installing. |
| Windows | The current Windows media session, read by the `NowPlaying` helper that comes with System Bridge. |

With several players open on Linux, System Bridge shows the first one playing, then the first one paused, preferring one with a track loaded. It also lists every player in `players`, so clients can show and control the others.

## Controlling playback

### In the web client

Open the **Media** page in the [web client](/using/web-client). The player at the top shows what's playing, with:

- Previous, play or pause, and next in the middle.
- Stop on the left, with shuffle and repeat beside it when the player has them. Repeat moves from off to all to one.
- The volume on the right. Hover over it, or focus it with the keyboard, to show volume down, mute and volume up. On a touch screen they're always shown.
- The position, which you can drag to seek when the player supports it.

A button is greyed out when the player says it can't do that, such as skipping on the last track.

On Linux, with more than one player open, a picker at the top of the player chooses which one it shows and controls. **Automatic** follows the one System Bridge picks, and your choice is kept in this browser. The other players sit below as smaller cards, each with play or pause and **Show** to pick it.

### Elsewhere

Use the [Home Assistant media player](/using/home-assistant#media-player) to see and control what's playing. The [CLI](/using/cli/media#media), [`MEDIA_CONTROL`](/api/websocket/media#media-control) and [MCP media tool](/api/mcp/media#system_bridge_media_control) also let you control playback. On Linux, you can pick a player, seek, set the volume and change shuffle and repeat.

### How each platform controls it

| Platform | How |
| --- | --- |
| Linux | System Bridge controls the player the Media module shows over MPRIS. Volume up and down change its volume by 5%. Mute sets it to 0, or back to where it was when it's already muted. Some players, such as Chromium, ignore volume changes. |
| Windows | System Bridge presses the media keys, so it controls whichever app responds to them. |

## Audio

Open **Audio** in the web client to set the volume of speakers, headphones or a microphone, mute or unmute them, or choose the default input and output. You can also use the [Home Assistant dashboard](/using/home-assistant#dashboard).

On Linux, the **Apps** card lists each app playing sound. Adjust its volume or mute it without affecting other apps. To move an app's sound to another output, use the app and output IDs from the [audio data](/api/data/media#audio) with the [CLI](/using/cli/media#audio), [`AUDIO_CONTROL`](/api/websocket/media#audio-control) or the [MCP audio tool](/api/mcp/media#system_bridge_audio_control). These also take a device ID to control an input or output.

- **Linux** uses `pactl`, which needs PulseAudio or PipeWire with `pipewire-pulse`. Changes made with your volume keys or another mixer show up straight away.
- **Windows** uses the system's audio endpoints. Changes show up within a second.
- **macOS** isn't supported yet, so it reports no devices.

## Sharing media folders

Media directories are folders you share with clients that browse files, such as the Home Assistant [media source](/using/home-assistant#media-source). Your documents, downloads, home, music, pictures and videos folders are always shared with [clients that have a key](/features/remote-control#security). Add others for things like a recordings folder or a second drive.

1. In the web client, open the **Media** page and scroll to **Media directories**.
2. Under **Add a directory**, enter a **Name**, such as "Recordings", and the folder's **Path**. The folder must already exist.
3. Select **Add**.

To stop sharing a folder, select the bin button next to it.

Clients can list a shared folder's files with [`GET_FILES`](/api/websocket/files#list-files) or the [MCP file tools](/api/mcp/data#system_bridge_list_files), and download them from [`/api/media/file/data`](/api/media-file-data). Only common image, audio, video and document types up to 100 MB can be downloaded, and only from inside a shared folder.
