---
name: system-bridge-landing-content-updates
description: Update the System Bridge docs home page, built with Blume and @timmo001/docs-kit. Use when editing docs/src/content/docs/index.mdx, its cards, the home banner, or the logos and brand images.
---

# Home Page Updates

Use when changing the docs home page at `/`.

## Where to edit

- Content: `docs/src/content/docs/index.mdx`. Its `title` and `description` show in the home banner.
- Banner: docs-kit's `HomeBanner`, added in `docs/components.ts`. Size it with the `--home-banner-*` properties in `docs/theme.css`. Change the banner itself in the docs-kit repository.
- Logos: `docs/public/logo-light.svg` and `docs/public/logo-dark.svg`. Share cards and brand images use `docs/src/assets/logo.svg`; run `bun run brand` from `docs/` after changing it, and upload `.github/social-preview.png` in the repository settings by hand.

## Patterns

- The home page is the hub for the whole site: "Get started" for the Start pages, then "Everything here" with a `### [Section](/section)` heading, a sentence, and `PageCards` for each section's pages.
- `PageCards` shows each page's title and description from its frontmatter, so change a card's text on the page itself, not here.
- Use `Card` and `CardGroup` only for links off the site, such as Discussions and Issues. Icons are Lucide names, such as `gauge`, `terminal` or `headphones`.
- Don't list things that a section page already lists, such as the data modules: link to the page instead.

```mdx
### [Features](/features)

What it reads from your computer, and what it can do on it.

<PageCards paths={["/features/monitoring", "/features/remote-control"]} cols={3} />
```

## Copy

- Keep each section's sentence to what the reader finds there.
- Write in plain UK English, with no em-dashes or marketing tone.

## Check it

With `mise run serve:docs` running, open `https://docs.system-bridge.localhost/` at desktop and phone widths, in light and dark mode. Then build with `bun run build --isolated` from `docs/`.
