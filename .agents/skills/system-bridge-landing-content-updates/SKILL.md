---
name: system-bridge-landing-content-updates
description: Update the System Bridge docs home page, a landing page built with Blume and @timmo001/docs-kit. Use when editing docs/src/content/docs/index.mdx, its demo, install commands, features or questions, or the logos and brand images.
---

# Home Page Updates

Use when changing the docs home page at `/`.

## Where to edit

- Content: `docs/src/content/docs/index.mdx`, a `mode: custom` page built from docs-kit's landing page parts: `LandingOpening`, `DemoStage`, `InstallSwitch`, `InstallOption`, `FeatureGrid`, `Feature` and `Question`. [Landing pages](https://groundwork.timmo.dev/workflow/landing-pages) has their props. Change a part itself in Groundwork, and never style one here.
- Demo: `client/web/src/demo/`. `stage.ts` joins the page's stage and `say.ts` writes the status line. The frame names it knows are `phone` and `computer`.
- Theme: `docs/components/header-search.astro` names the Groundwork theme `docs/theme.css` imports, so the install switches and the demo match it. Change both together.
- Logos: `docs/public/logo-light.svg` and `docs/public/logo-dark.svg`. Share cards and brand images use `docs/src/assets/logo.svg`; run `bun run brand` from `docs/` after changing it, and upload `.github/social-preview.png` in the repository settings by hand.

## Patterns

- Commands match the ones on `/install/linux` and `/install/windows` exactly. Change them in both places.
- A feature is a title, a sentence and one link. Don't list what a section page already lists: link to the page instead.
- When a heading goes, add its old anchor under `"/"` in `docs/moved-sections.ts`.
- Mode `custom` has no sidebar or site footer, so the links a footer would have are the page's last line.

## Copy

- Say only what the docs confirm, and leave out any number they don't.
- Write in plain UK English, with no em-dashes or marketing tone.

## Check it

With `mise run serve:docs` running, open `https://docs.system-bridge.localhost/` at desktop and phone widths, in light and dark mode. Press play on the phone: the computer follows and the line under the headline says so. Nothing should play or move before that. Then build with `bun run build --isolated` from `docs/`.
