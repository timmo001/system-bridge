---
title: Files and URLs
description: Browse directories, inspect files, list disk mounts and open a path or URL on the computer.
search:
  keywords:
    - GET_DIRECTORIES
    - DIRECTORIES
    - GET_DIRECTORY
    - DIRECTORY
    - GET_FILES
    - FILES
    - GET_FILE
    - FILE
    - VALIDATE_DIRECTORY
    - DIRECTORY_VALIDATED
    - GET_DISK_MOUNTS
    - DISK_MOUNTS
    - OPEN
    - OPENED
    - media.directories
    - folders
---

Browse files and directories, check paths and open files or URLs over the [WebSocket](/api/websocket). Get base directory keys from [`GET_DIRECTORIES`](/api/websocket/files#list-directories). For disk usage, see the [`disks` module](/api/data/hardware#disks).

## Files & directories

The base directory keys are `documents`, `downloads`, `home`, `music`, `pictures` and `videos`, plus any custom directories in the [`media.directories` setting](/api/websocket/settings#settings-keys).

### List directories

Send `GET_DIRECTORIES` with no data to list the available base directories. The response type is `DIRECTORIES`.

```json title="Request"
{
    "id": "abc123",
    "event": "GET_DIRECTORIES",
    "data": {}
}
```

### Get a directory

Send `GET_DIRECTORY` with the base directory key to look up one directory. The response type is `DIRECTORY`.

```json title="Request"
{
    "id": "abc123",
    "event": "GET_DIRECTORY",
    "data": {
        "base": "documents"
    }
}
```

### List files

Send `GET_FILES` with a base directory and optionally a relative `path` within it to list files. The response type is `FILES`.

```json title="Request"
{
    "id": "abc123",
    "event": "GET_FILES",
    "data": {
        "base": "documents",
        "path": "subfolder"
    }
}
```

### Get a file

Send `GET_FILE` with the absolute `path` to a file to get its information. The response type is `FILE`.

```json title="Request"
{
    "id": "abc123",
    "event": "GET_FILE",
    "data": {
        "path": "/home/user/Documents/example.txt"
    }
}
```

To read the contents of a media file, use the [Media File Data](/api/media-file-data) HTTP endpoint instead.

### Validate a directory

Send `VALIDATE_DIRECTORY` with a `path` to check whether it exists and is a directory. The response type is `DIRECTORY_VALIDATED`, with a `data.valid` boolean.

```json title="Request"
{
    "id": "abc123",
    "event": "VALIDATE_DIRECTORY",
    "data": {
        "path": "/home/user/Music"
    }
}
```

### Get disk mounts

Send `GET_DISK_MOUNTS` with no data to list mounted disks. The `DISK_MOUNTS` response groups them into primary and secondary (bind and squashfs) mounts.

```json title="Request"
{
    "id": "abc123",
    "event": "GET_DISK_MOUNTS",
    "data": {}
}
```

## Open a path

Send `OPEN` with a `path` to open a file or folder with the default application. The response type is `OPENED`.

```json title="Request"
{
    "id": "abc123",
    "event": "OPEN",
    "data": {
        "path": "C:\\users\\user\\Downloads\\example.txt"
    }
}
```

## Open a URL

Send `OPEN` with a `url` to open it in the default browser. The response type is `OPENED`.

```json title="Request"
{
    "id": "abc123",
    "event": "OPEN",
    "data": {
        "url": "https://timmo.dev"
    }
}
```
