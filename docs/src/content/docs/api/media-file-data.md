---
title: Media file data
description: Download a file or get a signed URL to share it without sharing your key.
search:
  keywords:
    - /api/media/file/url
    - /api/media/file/data
    - signed URL
    - expiresIn
    - download
    - cast
    - media.directories
---

System Bridge returns the original file, so an image request returns the image bytes, an audio request returns the audio, and so on.

## Authentication

To read a file yourself, send your [client key](/api#authentication) in the request header. For another device, such as a cast speaker, ask System Bridge to sign a URL. It holds no key and only lets the device read that file until the URL expires.

### Get a signed URL

```http
POST /api/media/file/url
Authorization: Bearer {key}
Content-Type: application/json

{ "base": "music", "path": "albums/song.mp3", "expiresIn": 3600 }
```

```json title="Response"
{
  "url": "/api/media/file/data?base=music&expires=1794771735&path=albums%2Fsong.mp3&sig=…",
  "expires": 1794771735
}
```

`expiresIn` is in seconds. The default and maximum are both 24 hours. `url` is relative to the [base URL](/api#base-url). System Bridge makes a new signing secret each time it starts, so signed URLs stop working when it restarts. The [Python connector's](/api/connectors#python) `HTTPClient.media_file_url()` returns the full URL.

## Request

```http
GET /api/media/file/data?base={base}&path={path}&expires={expires}&sig={sig}
```

- `base`: the base directory to serve from (see below).
- `path`: the path to the file, relative to `base`.
- `expires`: when the URL stops working, in Unix seconds.
- `sig`: the signature.

Use all four parameters for a signed URL. With a client key in the header, you only need `base` and `path`.

### Deprecated: the API token

Until the [old API token](/keys#the-old-api-token) is removed, two older ways still work:

- A URL signed by the client. `sig` is the hex HMAC-SHA256 of `base`, `path` and `expires` joined by newlines, keyed with the token.
- The token itself as `token`, in place of `expires` and `sig`. This puts it in the URL, where it can end up on other devices and in their logs. System Bridge logs a warning the first time it's used.

### Base directories

`base` is one of the built-in keys:

- `documents`
- `downloads`
- `home`
- `music`
- `pictures`
- `videos`

You can also use any of your XDG user directories, or a custom directory configured in `media.directories` in your [settings](/api/websocket/settings#settings), by its name. To find the names, [list the directories](/api/websocket/files#list-directories).

## Constraints

The endpoint only serves regular files that meet these limits:

- **File type**: the extension must be one of the allowed media types. Images (`jpg`, `jpeg`, `png`, `gif`, `bmp`, `webp`), audio (`mp3`, `wav`, `flac`, `aac`, `ogg`, `m4a`), video (`mp4`, `avi`, `mkv`, `mov`, `wmv`, `webm`), and documents (`txt`, `pdf`, `doc`, `docx`, `xls`, `xlsx`).
- **Size**: files larger than 100 MB are rejected.
- **Path safety**: `path` is resolved inside `base`. Attempts to escape the base directory (for example with `..`) are rejected.

## Response

On success, the file is streamed back with its `Content-Type`, `Content-Length`, and an inline `Content-Disposition` header.

### Errors

Errors return a JSON body of the form `{ "error": "..." }` with one of these status codes:

| Status | Meaning |
| --- | --- |
| `400 Bad Request` | Missing `base` or `path`, an invalid base directory, or the path is not a regular file. |
| `401 Unauthorized` | No valid client key, signed URL or legacy token. The signature may have expired. |
| `403 Forbidden` | The path escapes the base directory, or the file type is not allowed. |
| `404 Not Found` | The file does not exist. |
| `413 Payload Too Large` | The file is larger than 100 MB. |
| `405 Method Not Allowed` | The request was not a `GET`. |
