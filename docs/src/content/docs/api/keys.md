---
title: Keys
description: List clients, make or remove a key, or exchange the old API token for a key.
search:
  keywords:
    - /api/keys
    - /api/keys/exchange
    - API token
    - clients
    - revoke
    - usedInUrl
    - Settings > Devices
---

The web client uses `/api/keys` under **Settings > Devices**. All three methods need an [existing key in the request header](/api#authentication). If you don't have one, see [Making a key](/keys#making-a-key).

## List the clients with a key

```http
GET /api/keys
Authorization: Bearer {key}
```

```json title="Response"
{
  "clients": [
    {
      "id": "owner",
      "name": "Owner",
      "kind": "owner",
      "scopes": ["all"],
      "created": "2026-11-15T18:33:06Z",
      "lastUsed": "2026-11-15T18:42:24Z"
    },
    {
      "id": "4c1f…",
      "name": "Pixel 9",
      "kind": "android",
      "scopes": ["all"],
      "created": "2026-11-15T19:02:11Z"
    },
    {
      "id": "8b2e…",
      "name": "Home Assistant MCP",
      "kind": "key",
      "scopes": ["all"],
      "created": "2026-11-15T19:10:40Z",
      "lastUsed": "2026-11-15T19:12:03Z",
      "usedInUrl": "2026-11-15T19:11:02Z"
    }
  ]
}
```

The response lists clients, never the keys themselves.

| Field | Meaning |
| --- | --- |
| `kind` | How the client got its key, such as `android` from [pairing](/api/pairing), `web` for a browser, `key` for one made by hand, `cli` for one made on the computer or `owner` for the [owner key](/keys#the-owner-key). |
| `lastUsed` | When the client last used the key. Left out until the first use and updated at most once a minute. |
| `usedInUrl` | When the client first sent the key in a URL to the [MCP server](/api/mcp/connecting), where it can end up in history or logs. A new key for the client clears it. |

## Make a key

Give the key a name you'll recognise. A missing or blank name gets `400`.

```http
POST /api/keys
Authorization: Bearer {key}
Content-Type: application/json

{ "name": "My script" }
```

```json title="Response"
{
  "key": "system-bridge_client_…",
  "client": { "id": "8b2e…", "name": "My script", "kind": "key" }
}
```

Save `key` from this response. You can't fetch it again.

## Remove a key

Use the `id` from the client list. The client signs out at once and can't connect again until it has another key.

```http
DELETE /api/keys?id={client id}
Authorization: Bearer {key}
```

Returns `204` when removed, `400` if `id` is missing, `403` for the [owner key](/keys#the-owner-key), which only the CLI on the computer can replace, or `404` if there's no client with that ID.

## Exchange the API token

Send the [old API token](/keys#the-old-api-token) instead of a key, then use the returned key for future requests. Keep the same `client.id` so exchanging again replaces the client's key rather than adding another. This route goes away when support for the shared token ends.

```http
POST /api/keys/exchange
Authorization: Bearer {token}
Content-Type: application/json

{
  "client": { "id": "a3f0…", "name": "Home Assistant", "kind": "home-assistant" }
}
```

```json title="Response"
{
  "key": "system-bridge_client_…",
  "client": { "id": "a3f0…", "name": "Home Assistant", "kind": "home-assistant" }
}
```

A wrong token, or a key, gets `401`. A client without an `id`, `name` or `kind` gets `400`. The `id` `owner` is reserved for the owner key and gets `403`.
