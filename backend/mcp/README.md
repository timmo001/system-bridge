# System Bridge MCP server

This package serves [Model Context Protocol tools](https://system-bridge.timmo.dev/api/mcp)
at `/api/mcp`. See [Developing the MCP server](https://system-bridge.timmo.dev/developing/mcp-server)
for authentication, transports and how to add a tool.

Register tools in `tools.go` and handle them in `handlers.go`. Keep the input
schemas, typed handler inputs and [public tools reference](https://system-bridge.timmo.dev/api/mcp/#tools)
in sync. Update the relevant pages in `docs/src/content/docs/api/mcp/*.mdx`.

The SDK infers each tool's output schema from its Go result type and checks
results against it. In `tools.go`, `getDataOutputSchema` handles the recursive
Windows sensor type by leaving `subhardware` elements untyped. It also allows
`null` for maps because Go encodes a nil map as `null`.

## Testing

Run `mise run test` from the repository root. `server_test.go` covers
authentication, Streamable HTTP and WebSocket clients, tool discovery,
schemas and handler results.
