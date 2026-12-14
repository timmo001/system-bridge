# System Bridge Docs - Agent Guide

This directory holds the System Bridge documentation site, built with Blume and `@timmo001/docs-kit`. Keep changes focused on content, and keep shared layout, theme and config changes in the docs-kit repository rather than copying them here.

## Commands

Run from `docs/`:

- Install deps: `bun install` (the docs are part of the root Bun workspace)
- Build: `bun run build` (strict: fails on content errors)
- Check links and anchors: `bun run validate`
- Preview the build: `bun run preview`
- Regenerate brand images: `bun run brand`
- Show what a deploy would change: `mise run docs:plan` from the repo root

From the repo root: `mise run docs:build`, `mise run docs:validate` and `mise run docs:lint`. From an agent, start the dev server in the background with `mise run serve:docs`; it is at `https://docs.system-bridge.localhost`. While it runs, `blume build` refuses to run, so use `bun run build --isolated` to check a change. Use `mise run docs:dev` only for foreground debugging.

## Stack

- Blume (Astro-based) with `@timmo001/docs-kit` for the config, home banner, header GitHub link and theme.
- Server output on Cloudflare Workers, so the docs MCP server at `/mcp` works. `llms.txt`, `llms-full.txt` and a Markdown copy of each page are generated too.
- Bun only. Pin dependencies to exact versions.

## Layout

- Content: `src/content/docs/` (Markdown and MDX with frontmatter). File names are kebab-case and map to routes.
- Site details, header tabs, sidebar, search and redirects: `blume.config.ts`.
- Layout and MDX components: `components.ts`. Blume reads it without running it, so import components there directly. The site's own components are in `components/`.
- Where each section of a split page went: `moved-sections.ts`.
- Theme: `theme.css`, which starts with docs-kit's theme import.
- Logos: `public/logo-light.svg` and `public/logo-dark.svg` for the header and banner, `src/assets/logo.svg` for share cards and brand images.
- Generated: `.blume/`, `.blume-verify/` and `dist/`. Never edit them.

## Writing pages

- Frontmatter needs `title`, `description` and `search.keywords`. The description is what hub cards show, so make it say what the page is for. Keywords are the words people search for that aren't in the title, such as event names, commands and module names.
- One topic per page. Document each thing once, on the page that owns it, and link to it from the others.
- Start headings at `##`, in order.
- Callouts (`:::note`, `:::tip`, `:::warning`, `:::danger`) and components only render in `.mdx` files. Use `.mdx` for any page that needs them.
- Components need no imports: `Card`, `CardGroup`, `Tabs` and `Tab`, `Steps` and `Step`, `Badge` and more. Icons are Lucide names, such as `terminal` or `gauge`.
- Hubs list their pages with `<PageCards paths={["/a", "/b"]} />`, which shows each page's title and description. `cols` sets how many to a row, 2 by default.
- Internal links are root-relative, such as `/features/commands` or `/api/websocket/media#media-control`. `bun run validate` checks them.
- External links open in a new tab automatically.
- Tag every code fence with a language. Put a title after it, such as ` ```ini title="~/.config/autostart/system-bridge.desktop" `.
- Write in plain UK English, with no em-dashes.

## Navigation

- Each section has a header tab: Start (`/`), Using, Features, API and Developing. A tab's sidebar shows only the pages under its path.
- Add every new page to its section's group in the sidebar in `blume.config.ts`, and to its section hub's `PageCards`. Keep the groups flat: Blume's folding group display fails axe.
- When a page moves or is renamed, add a redirect from its old route in `blume.config.ts`.
- When sections move to another page, keep the old page as a hub, or as a landing page hidden with `sidebar: hidden: true`, with `<MovedSections />` after its frontmatter. Add each old anchor and its new page to `moved-sections.ts`, so links into released apps and READMEs keep working. `<MovedSections />` fails the build on a page with no entry there.

## Project skills

- `system-bridge-docs-page-workflow` - add or restructure a docs page
- `system-bridge-landing-content-updates` - edit the home page
