---
name: system-bridge-docs-page-workflow
description: Add or restructure a page in the System Bridge docs site under docs/, built with Blume and @timmo001/docs-kit - create the content file, set frontmatter and search keywords, wire the tab, sidebar, hub and redirects, forward moved sections, and check links. Use when adding, moving, splitting or restructuring documentation pages in docs/src/content/docs/.
---

# Docs Page Workflow (Blume)

Use when adding or restructuring pages in the `docs/` site. Read `docs/AGENTS.md` first.

## Create a page

1. Pick its section: Start (`/`), Using (`/using`), Features (`/features`), API (`/api`) or Developing (`/developing`). Each has a header tab and a hub page.
2. Add a kebab-case file under that section in `docs/src/content/docs/`. Use `.mdx` if the page needs callouts or components, otherwise `.md`.
3. Give it frontmatter with `title`, `description` and `search.keywords`.
4. Start headings at `##`.
5. Cover one topic. If another page already explains part of it, link there rather than repeat it.

````mdx
---
title: Commands
description: Let clients run programs you choose on the machine running System Bridge.
search:
  keywords:
    - EXECUTE_COMMAND
    - allowlist
---

:::warning
Any client with a key can run every command on the allowlist.
:::

```bash
system-bridge client key list
```
````

Components need no imports. Hubs link their pages with `PageCards`, which shows each page's title and description:

```mdx
## See what's happening

<PageCards paths={["/features/monitoring", "/features/services"]} />
```

Use Blume's `Card` and `CardGroup` only for links off the site. Icons are Lucide names. Check a component's props in Blume's components docs through its docs MCP server when one is configured.

## Wire it up

1. Add the route to its section's group in the sidebar in `docs/blume.config.ts`. Keep groups flat, with a `root` and `items`:

   ```ts
   { label: "Features", root: "/features", items: ["/features/monitoring", "/features/commands"] }
   ```

2. Add it to the section hub's `PageCards`, and to the home page's "Everything here" list when it's a section's main page.

3. When a page moves or is renamed, add a redirect from the old route in the same file:

   ```ts
   { from: "/settings/commands", to: "/features/commands" }
   ```

4. When sections of a page move to other pages, keep the old page as a hub (or a hidden landing page, with `sidebar:` / `  hidden: true` in its frontmatter) and put `<MovedSections />` after its frontmatter. Map each old anchor to its new page in `docs/moved-sections.ts`:

   ```ts
   "/features/remote-control": { audio: "/features/media#audio" },
   ```

   Keep a moved section's heading text, so its anchor stays the same on its new page.

5. Link to it from related pages with root-relative links, such as `/features/commands#adding-a-command`.

## Check it

From the repo root:

```bash
mise run docs:build
mise run docs:validate
mise run docs:lint
```

If the dev server is running through `mise run serve:docs`, build with `bun run build --isolated` from `docs/` instead, and view the page at `https://docs.system-bridge.localhost`.
