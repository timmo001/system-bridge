---
title: Status and health
description: Check whether the System Bridge backend is running, without a key.
search:
  keywords:
    - GET /api
    - /api/health
    - version
    - timestamp
    - uptime check
---

Neither endpoint needs a key. Use `/api` for a quick check or `/api/health` if you also need the backend version.

## Status

```http
GET /api
```

Returns a JSON object confirming the API is running:

```json title="Response"
{
    "status": "success",
    "message": "API is running",
    "data": {}
}
```

## Health

```http
GET /api/health
```

Returns the health status, current time and backend version, even if the [version header](/api#version-header) doesn't match:

```json title="Response"
{
    "status": "healthy",
    "timestamp": "2025-01-01T12:00:00Z",
    "version": "5.0.0"
}
```
