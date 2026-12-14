# System Bridge docs

Edit the pages in `src/content/docs/`. See [The docs site](https://system-bridge.timmo.dev/developing/docs)
for writing pages, keeping links working and publishing the site.

Run from `docs/`:

```bash
bun install
bun run dev
```

Use `bun run build` to check the production build (`bun run build --isolated`
while the dev server is running) and `bun run validate` to check links and anchors.
