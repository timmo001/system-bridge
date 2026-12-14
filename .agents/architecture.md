# Architecture

## Code Structure

```text
.
├── main.go              # Entry point - CLI commands, systray, signal handling
├── backend/             # HTTP and WebSocket server implementation
│   ├── backend.go       # Main backend orchestration
│   ├── http/            # HTTP endpoints
│   ├── websocket/       # WebSocket server and message handlers
│   └── mcp/             # MCP (Model Context Protocol) server
├── data/                # Data collection system
│   └── module/          # Data modules (cpu, memory, disks, etc.)
├── event/               # Event system
│   └── handler/         # Event handlers for WebSocket messages
├── keys/                # Client keys: making, checking and storing them, to Groundwork's spec
├── settings/            # Settings management (settings.go)
├── utils/               # Shared utilities
│   ├── token.go         # The old shared token, until it's removed
│   └── handlers/        # Action handlers (filesystem, keyboard, media, notification, power)
├── types/               # Shared type definitions
├── bus/                 # Internal event bus
├── discovery/           # mDNS service discovery
└── client/web/          # Lit + Vite frontend (embedded via go:embed)
```

## Data Module System

Data modules live under `data/module/`. Each module collects specific system information.

### OS-Specific Code Pattern

**Important:** This is the required pattern for all OS-specific functionality:

- Top-level file (e.g., `data/module/system.go`) acts as a thin facade
- OS-specific implementation goes in a subpackage (e.g., `data/module/system/`)
- Use build tags in subpackage files: `//go:build linux` or `//go:build windows`
- The facade imports and calls the subpackage (e.g., `system.GetCameraUsage()`)

**Example structure:**

```text
data/module/
  system.go              # Facade, imports system subpackage
  system/
    system_linux.go      # //go:build linux
    system_windows.go    # //go:build windows
    system_darwin.go     # //go:build darwin
```

**Already using this pattern:** `displays`, `gpus`, `media`, `system`

## API and Authentication

- **Client keys**: each client signs in with its own key, from pairing, the
  web client's Devices page or `system-bridge client key create`
  - `keys/` makes and checks keys and keeps only their hashes in `keys.json`;
    `keys.Auth` checks a request
  - HTTP and MCP take `Authorization: Bearer`; a WebSocket's first message is
    `{"type":"auth","key":...}`; `/api/mcp` alone also takes `?key=`
  - The CLI signs in with the owner key, read with `keys.LoadOwnerKey()`
  - The old shared token (`utils/token.go`) still works until it's removed
- **Port**: Read from `SYSTEM_BRIDGE_PORT` environment variable (default: 9170)
- **Settings**: Managed by `settings/settings.go` (shared across packages)

## Backend Services

1. **HTTP Server** (`backend/http/`): REST endpoints for system control and data access

2. **WebSocket Server** (`backend/websocket/`):
   - Core: `websocket.go`
   - Message handling: `messages.go`
   - Handler registration: `handlers.go`
   - Internal access: `instance.go`

3. **MCP Server** (`backend/mcp/`):
   - Model Context Protocol server for AI assistant integration
   - Exposes system capabilities as standardized tools
   - Streamable HTTP and WebSocket transports, signed in with a key
   - See [Developing the MCP server](https://system-bridge.timmo.dev/developing/mcp-server) and `backend/mcp/README.md`

4. **Event Handlers** (`event/handler/`):
   - Each handler registers itself and processes specific event types
   - Functions should be in separate packages under `event/handler/<module>/`

## Web Client Embedding

The Vite static build is embedded at compile time:

```go
//go:embed all:client/web/dist/*
var webClientContent embed.FS
```

The Makefile ensures proper build sequencing and file sync verification.

## Schema Generation

The project includes an automatic schema generator that keeps frontend and backend types in sync:

```bash
# Generate Effect schemas from Go types (runs automatically during build)
mise run generate:schemas
```

**How it works:**

- Parses Go struct definitions and string enums in the `types/` directory
- Generates Effect schemas in `connector/typescript/src/generated/modules.ts`, each with a same-name type
- Runs automatically before `mise run build:all` or `mise run build:client:web` when a file under `types/` or the generator has changed
- The generator lives in `tools/generate-schemas/`

**Important:** Never manually edit `connector/typescript/src/generated/modules.ts` - it's auto-generated. When adding new types to `types/`, run `mise run generate:schemas` to update the schemas.

## Web Client Development

The web client is a Lit + Vite application in `client/web/`:

```bash
cd client/web

# Install dependencies
bun install

# Development mode
bun run dev

# Build (static export for embedding)
bun run build

# Linting and formatting
bun run format:check
bun run format:write
bun run typecheck

# Show what deploying the hosted copy would change
bun run plan
```

The same build is also served at `system-bridge-client.timmo.dev` by the
`system-bridge-client` Worker, from the Alchemy stack in
`client/web/alchemy.run.ts`. `.github/workflows/deploy-web-client.yml`
deploys it on pushes to `dev` that change the client or the TypeScript
connector.

## CLI Commands for Testing

Test data modules locally before committing:

```bash
# List all data modules
system-bridge client data list
# Or locally: go run . client data list

# Run a single module
system-bridge client data run --module cpu --pretty
# Or locally: go run . client data run --module cpu --pretty

# Run all modules
system-bridge client data run --all --pretty
# Or locally: go run . client data run --all --pretty

# Other client commands
system-bridge client key create <name>        # Make a client key, printed once
system-bridge client key list                 # List the clients with a key
system-bridge client token                    # Print the old shared API token
system-bridge client notification             # Send test notification
system-bridge client discovery list           # List discovered services
```

## Dependency Management

### Adding Go Dependencies

```bash
# Add a new dependency
go get github.com/username/package

# After adding, always tidy
go mod tidy

# Verify module integrity
go mod verify
```

### Adding Web Client Dependencies

```bash
cd client/web

# Add dependency
bun add package-name

# Add dev dependency
bun add -D package-name

# Update dependencies
bun update

# Check for outdated packages
bun outdated
```

**When adding new dependencies:**

- Prefer well-maintained packages with active communities
- Check license compatibility
- Document any system dependencies in README.md
