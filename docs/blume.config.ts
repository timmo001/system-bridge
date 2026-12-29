import { docsConfig } from "@timmo001/docs-kit/blume";
import { defineConfig } from "blume";

export default defineConfig(
  docsConfig({
    title: "System Bridge",
    description:
      "Monitor and control your system from the web client, Home Assistant, the terminal or your own code.",
    site: "system-bridge.timmo.dev",
    github: { owner: "timmo001", repo: "system-bridge", branch: "dev" },
    // The changelog is read from GitHub's releases on every build. The
    // docs:build and docs:validate tasks leave it out, so they don't fail when
    // GitHub's limit on requests without a token is used up
    releases: process.env.DOCS_CHANGELOG === "false" ? false : {},
    search: {
      // Event names, commands, module fields and tool names are mostly in code
      indexing: { includeCodeBlocks: true },
      popular: [
        { href: "/install", icon: "download", label: "Install" },
        { href: "/keys", icon: "key-round", label: "Keys" },
        { href: "/using/home-assistant", icon: "house", label: "Home Assistant" },
        { href: "/using/cli", icon: "square-terminal", label: "CLI" },
        { href: "/api/data", icon: "database", label: "Data modules" },
        { href: "/api/mcp", icon: "bot", label: "MCP server" },
      ],
    },
    navigation: {
      // A tab per section. Under a tab the sidebar shows only that section's
      // groups, matched on the tab's path; Start shows the pages under no tab
      tabs: [
        { label: "Start", path: "/" },
        { label: "Using", path: "/using" },
        { label: "Features", path: "/features" },
        { label: "API", path: "/api" },
        { label: "Developing", path: "/developing" },
      ],
      sidebar: {
        // Flat groups: Blume's folding `group` display puts each group's
        // link inside the <summary> that folds it, which axe fails as nested
        // controls
        items: [
          "/",
          "/demo",
          {
            label: "Install",
            root: "/install",
            items: [
              "/install/linux",
              "/install/windows",
              "/install/macos",
              "/install/updates",
              "/install/optional-dependencies",
            ],
          },
          {
            label: "Running",
            root: "/running",
            items: ["/running/linux", "/running/windows", "/running/configuration"],
          },
          "/keys",
          "/privacy",
          "/llms",
          {
            label: "Using",
            root: "/using",
            items: [
              "/using/desktop",
              "/using/web-client",
              "/using/android",
              "/using/home-assistant",
              "/using/omarchy",
              {
                label: "CLI",
                root: "/using/cli",
                items: [
                  "/using/cli/keys",
                  "/using/cli/app",
                  "/using/cli/data",
                  "/using/cli/media",
                  "/using/cli/desktop",
                  "/using/cli/devices",
                  "/using/cli/system",
                  "/using/cli/commands",
                ],
              },
            ],
          },
          {
            label: "Features",
            root: "/features",
            items: [
              "/features/monitoring",
              "/features/remote-control",
              "/features/media",
              "/features/desktop",
              "/features/devices",
              "/features/power",
              "/features/notifications",
              "/features/commands",
              "/features/services",
              "/features/discord",
            ],
          },
          {
            label: "API",
            root: "/api",
            items: [
              "/api/connectors",
              {
                label: "HTTP",
                root: "/api/http",
                items: [
                  "/api/status",
                  "/api/media-file-data",
                  "/api/event",
                  "/api/keys",
                  "/api/pairing",
                  "/api/push",
                  "/api/releases",
                ],
              },
              {
                label: "WebSocket",
                root: "/api/websocket",
                items: [
                  "/api/websocket/data",
                  "/api/websocket/input",
                  "/api/websocket/media",
                  "/api/websocket/desktop",
                  "/api/websocket/devices",
                  "/api/websocket/power",
                  "/api/websocket/notifications",
                  "/api/websocket/files",
                  "/api/websocket/commands",
                  "/api/websocket/settings",
                ],
              },
              {
                label: "Data modules",
                root: "/api/data",
                items: [
                  "/api/data/hardware",
                  "/api/data/system",
                  "/api/data/media",
                  "/api/data/desktop",
                  "/api/data/devices",
                ],
              },
              {
                label: "MCP server",
                root: "/api/mcp",
                items: [
                  "/api/mcp/connecting",
                  "/api/mcp/code-mode",
                  "/api/mcp/data",
                  "/api/mcp/media",
                  "/api/mcp/desktop",
                  "/api/mcp/hyprland",
                  "/api/mcp/devices",
                  "/api/mcp/input",
                  "/api/mcp/system",
                  "/api/mcp/commands",
                ],
              },
            ],
          },
          {
            label: "Developing",
            root: "/developing",
            items: [
              "/developing/building",
              "/developing/checks",
              "/developing/clients",
              "/developing/connectors",
              "/developing/mcp-server",
              "/developing/docs",
            ],
          },
        ],
      },
    },
    // Pages from the old site, which served the docs under /docs, and pages
    // that moved since
    redirects: [
      { from: "/overview", to: "/" },
      { from: "/docs", to: "/" },
      { from: "/docs/install", to: "/install" },
      { from: "/docs/running", to: "/running" },
      { from: "/docs/cli", to: "/using/cli" },
      { from: "/cli", to: "/using/cli" },
      { from: "/docs/api/data", to: "/api/data" },
      { from: "/docs/api/media-file-data", to: "/api/media-file-data" },
      { from: "/docs/websocket/data-get", to: "/api/websocket/data#requesting-data" },
      {
        from: "/docs/websocket/data-register-listener",
        to: "/api/websocket/data#registering-as-a-listener",
      },
      { from: "/docs/websocket/data-receive", to: "/api/websocket/data#receiving-data" },
      {
        from: "/docs/websocket/exit-application",
        to: "/api/websocket/power#exit-application",
      },
      {
        from: "/docs/websocket/keyboard-keypress",
        to: "/api/websocket/input#keyboard-keypress",
      },
      { from: "/docs/websocket/keyboard-text", to: "/api/websocket/input#keyboard-text" },
      { from: "/docs/websocket/media-control", to: "/api/websocket/media#media-control" },
      {
        from: "/docs/websocket/notification",
        to: "/api/websocket/notifications#send-notification",
      },
      { from: "/docs/websocket/open-path", to: "/api/websocket/files#open-a-path" },
      { from: "/docs/websocket/open-url", to: "/api/websocket/files#open-a-url" },
      { from: "/docs/websocket/power-control", to: "/api/websocket/power#power-control" },
      { from: "/websocket/overview", to: "/api/websocket" },
      { from: "/api/websocket/overview", to: "/api/websocket" },
      { from: "/websocket/data-get", to: "/api/websocket/data#requesting-data" },
      {
        from: "/websocket/data-register-listener",
        to: "/api/websocket/data#registering-as-a-listener",
      },
      { from: "/websocket/data-receive", to: "/api/websocket/data#receiving-data" },
      { from: "/websocket/exit-application", to: "/api/websocket/power#exit-application" },
      { from: "/websocket/keyboard-keypress", to: "/api/websocket/input#keyboard-keypress" },
      { from: "/websocket/keyboard-text", to: "/api/websocket/input#keyboard-text" },
      { from: "/websocket/media-control", to: "/api/websocket/media#media-control" },
      { from: "/websocket/notification", to: "/api/websocket/notifications#send-notification" },
      { from: "/websocket/open-path", to: "/api/websocket/files#open-a-path" },
      { from: "/websocket/open-url", to: "/api/websocket/files#open-a-url" },
      { from: "/websocket/power-control", to: "/api/websocket/power#power-control" },
      { from: "/websocket/filesystem", to: "/api/websocket/files#files--directories" },
      { from: "/websocket/settings", to: "/api/websocket/settings#settings" },
      { from: "/websocket/command-execute", to: "/api/websocket/commands#execute-command" },
    ],
  }),
);
