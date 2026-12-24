# System Bridge - Agent Guidelines

Cross-platform application (Linux, Windows, macOS) that bridges system information to applications like Home Assistant via HTTP/WebSocket APIs.

## Quick Start

```bash
# Build and run
mise run build:all  # Build everything (frontend + backend)
mise run run        # Run backend + web in the foreground
mise run serve:all  # Start backend + web through pitchfork in the background
mise run test       # Run tests
mise run check      # Lint and test in parallel

# See all commands
mise tasks
```

**After editing Go code:** Always run `mise run format:go`. `lint:go` only checks formatting.

## Project Structure

- **Backend**: Go application (HTTP/WebSocket APIs)
- **MCP Server**: Model Context Protocol server
- **Web Client**: Lit + Vite (embedded in Go binary at `client/web/`). A hosted copy at `system-bridge-client.timmo.dev` is deployed separately as a Cloudflare Worker, from the Alchemy stack in `client/web/alchemy.run.ts` by the Deploy web client workflow on pushes to `dev`
- **Home Assistant frontend**: Lovelace dashboard, view and section strategies (`custom:system-bridge`) at `client/home-assistant/frontend/`, built into `system-bridge-dashboard.js` and published to the generated mirror `timmo001/system-bridge-dashboard`, with a release for each System Bridge release. It reads the integration's entities by their unique ID keys, so check `src/registry.ts` when Core changes them; `TODO(Core)` comments mark pages and sections waiting on Core entities
- **CLI**: Command-line interface
- **Docs**: Blume site at `docs/`, using `@timmo001/docs-kit`, deployed separately as a Cloudflare Worker with a docs MCP server at `/mcp`, from the Alchemy stack in `docs/alchemy.run.ts` by the Deploy docs workflow on pushes to `dev`
- **Omarchy plugin**: Publishable source at `omarchy-plugin/`; generated mirror at `timmo001/omarchy-system-bridge`
- **Android app**: `client/android/`, Groundwork's Kotlin shell around a WebView that opens each paired computer's web client, with a bundled pairing page in `page/` (a Bun workspace). `shell/` is synced from Groundwork's `android-shell` (`sync.json`); never edit it, change it in Groundwork and sync. Its JDK, Gradle and SDK are in `client/android/mise.toml`, apart from the root's, so run `mise run android:build`, `android:install` or `android:emulator` from the root. `.github/workflows/android.yml` signs each stable release with the shared Groundwork key and adds it to the F-Droid repository at `android.timmo.dev`
- **OpenCode plugin**: `opencode-plugin/`, loaded by OpenCode from this repository. It registers the `system-bridge` Code Mode namespace from `system-bridge agent tools --json` (the MCP server's tools, in `cli_agent.go`) and runs each with `system-bridge agent call`, so a new MCP tool needs no plugin change. Mark tools that only read with `readOnly` in `backend/mcp/tools.go`. It pins OpenCode's `@opencode/plugin` and Effect versions
- **Python connector**: `systembridgeconnector` at `connector/python/`, used by the Home Assistant integration. Published to PyPI with each stable release, using the release tag as its version
- **TypeScript connector**: `@timmo001/effect-system-bridge` at `connector/typescript/`, an Effect v4 connector used by the web client. Published to npm and JSR with each stable release, using the release tag as its version

## Key Conventions

- **Build system**: Always use mise tasks (`mise run <task>`), not direct `go build`
- **Package manager**: bun for all JavaScript/TypeScript. `client/home-assistant/frontend`, `client/web`, `connector/typescript` and `docs` are Bun workspaces sharing the root `bun.lock`; install with `mise run install:js` (or `bun install` in any of them). The web client takes the connector as `workspace:*`
- **Schema sync**: Run `mise run generate:schemas` after changing Go types in `types/`. Never hand-edit `connector/typescript/src/generated/modules.ts` - it is generated
- **Connector drift**: Run `mise run drift:connectors` after adding or changing an event, reply or model, and before every release. It compares both connectors with the backend
- **Git hooks**: Run `mise run install:hooks` once per checkout (it runs `hk install`, configured in `hk.pkl`). The post-commit hook refreshes the Nix hashes after a dependency change; the pre-push hook runs the shared Markdown, YAML, Actions and shell lints, then `lint:go` (including golangci-lint, as CI does) and `generate:schemas:check`
- **OS-specific code**: Use build tags in subpackages (see [architecture.md](.agents/architecture.md))
- **Logo and icons**: `.resources/system-bridge-logo.svg` is the only source. After changing it, run `mise run generate:icons`, which rewrites the app, tray, web client and docs icons, the README banner and the docs' brand images. Never edit those by hand

## Background Dev Servers

- Prefer the `serve:*` mise tasks over foreground `run:*` tasks when starting long-running dev servers from an agent or background workflow.
- `mise run serve:backend` starts the backend through pitchfork. It stands in for the installed service, so it keeps the fixed port `9170` and is also at `https://backend.system-bridge.localhost`. Pitchfork won't start a daemon whose port is taken, so the oneshot `backend-prep` daemon first stops any production `system-bridge` that owns `:9170` (systemd, Hyprland, desktop autostart, or manual shell) and records it; an `on_exit` hook restores it when dev stops, and skips it on a restart.
- `mise run serve:web` starts the Vite web client through pitchfork. It has no production counterpart. It serves `http://127.0.0.1:7680/`, or the next free port, and is always at `https://web.system-bridge.localhost` through the Pitchfork proxy; connect it to the backend on `localhost:9170`.
- `mise run serve:docs` starts the Blume docs site through pitchfork. It serves `http://127.0.0.1:7660/`, or the next free port, and is always at `https://docs.system-bridge.localhost`. Manage it with `mise run serve:docs:status`, `:logs`, `:restart` and `:stop`. Do not run `blume dev` or `mise run docs:dev` in the foreground from an agent. While it runs, `blume build` refuses to run, so check a change with `bun run build --isolated` from `docs/`.
- Test the web client and docs through those HTTPS addresses. Never add the proxy's own port, such as `:8443`, even if Pitchfork prints one: that means the 443 redirect is missing (it's lost on reboot), so run `pitchfork proxy doctor`, then `pitchfork proxy setup -y` to restore it. Use the `127.0.0.1` port only when the proxy isn't running.
- Use `mise run serve:status`, `mise run serve:logs`, `mise run serve:restart`, and `mise run serve:stop` for status, logs, restart, and cleanup.
- Keep direct `mise run run:*` usage for foreground debugging only, or when pitchfork is unavailable.
- The pitchfork config lives in `pitchfork.toml`; wrapper scripts live under `.scripts/linux/pitchfork-*.sh`.

## Platforms

- **OS**: Linux (prioritise Arch/Ubuntu), Windows (latest), macOS (experimental)
- **Architectures**: Intel/AMD/Apple Silicon only; no legacy/32-bit
- **Command examples**: PowerShell/winget (Windows), pacman + apt (Linux), Homebrew (macOS). Document new external dependencies per-OS in README.md

## Web Client

- Uses the `~/` path alias and the `UIElement` mixin from `~/mixins`
- Data comes from the `@timmo001/effect-system-bridge` connector, held in `effect/reactivity` Atoms (`src/lib/atoms.ts`) and read through `AtomController`; Effect Schema handles validation
- `src/lit-effect/` (`AtomController`, the router and `@storage`) is synced from Groundwork's `lit-effect` item (`sync.json`) and left out of Oxlint; never edit it, change it in Groundwork and sync. The app's routes live in `src/lib/router.ts`
- Checks: `cd client/web && bun run lint`, `bun run typecheck`, `bun run format:check`
- The docs site's read-only demo is this app with `src/lib/env.ts` swapped for `src/demo/env.ts` (`vite.demo.config.ts`, `mise run demo:build`). Nothing outside `src/demo/` imports from it. A new event the demo should answer goes in `reads` in `src/demo/socket.ts`; every other one is refused. `mise run test:client:web` runs its tests
- Show what a deploy of the hosted copy would change with `mise run plan:client:web`. CI deploys it, so don't run `deploy:client:web` by hand unless asked

## Packaging

```bash
mise run package:all   # DEB, RPM, Arch, Flatpak (Linux host only)
mise run package:deb            # or package:rpm / package:arch / package:flatpak
mise run package:windows-installer
```

## Omarchy Plugin

- Edit `omarchy-plugin/` in this repository. Do not edit the generated
  `timmo001/omarchy-system-bridge` repository directly.
- The plugin must remain self-contained and flat, with no subdirectories,
  symlinks or imports outside `omarchy-plugin/`.
- Run `mise run omarchy-plugin:validate` after changing it.
- A validated push to `dev` publishes the files git tracks in the directory,
  and the root `LICENSE`, to the generated repository through
  `.github/workflows/publish-omarchy-plugin.yml`, which calls the shared
  workflows in `timmo001/workflows`.

## Home Assistant Dashboard

- Edit `client/home-assistant/frontend/` in this repository. Do not edit the
  generated `timmo001/system-bridge-dashboard` repository directly.
- `hacs.json`, `README.md` and `.github/workflows/validate.yml` in that
  directory are only for the generated repository.
- `.github/workflows/publish-home-assistant-dashboard.yml` builds the dashboard
  and publishes it with the root `LICENSE` on each `dev` push that changes it.
  For each System Bridge release it creates a release with the same tag there,
  with `system-bridge-dashboard.js` and its attestation's Sigstore bundle as
  the only assets. The attestation itself is stored in this repository. To
  mirror an existing release again, run the workflow with its `release-tag`.

## Additional Documentation

- [Architecture](.agents/architecture.md) - Code structure, data modules, API design

## Project Skills

Task-scoped skills load on demand from `.agents/skills/` (registered via `skills.paths` in `opencode.json`):

- `system-bridge-go-backend` - Go backend patterns: error wrapping, graceful degradation, slog, context, nil safety
- `system-bridge-testing-workflow` - Go tests, web-client checks, browser testing with Playwright or Chrome DevTools, schema verification, act
- `system-bridge-troubleshooting` - build/runtime fixes and per-OS file locations
- `system-bridge-connector-python` - Python connector tasks, code style and release versioning
- `system-bridge-connector-typescript` - TypeScript connector layout, generated schemas, tasks and release versioning
- `system-bridge-release` - check the connectors for drift, then version, publish and sense-check a release (assets, PyPI, Arch, AUR)
- `system-bridge-nix-hashes` - keep the Nix package's dependency hashes current after a Go or Bun dependency change
- `system-bridge-docs-page-workflow` - add or restructure docs pages
- `system-bridge-landing-content-updates` - edit the docs landing page
