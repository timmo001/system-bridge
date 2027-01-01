/**
 * The read-only demo for the docs site: the real app with `src/lib/env.ts`
 * swapped for `src/demo/env.ts`. No service worker and no manifest.
 */
import { rename } from "node:fs/promises";
import { resolve } from "node:path";

import { themeBootScript } from "@timmo001/groundwork-tokens/page";
import { defineConfig, type Plugin } from "vite";

import { stageBootScript } from "./src/demo/boot";
import { demoThemeOptions } from "./src/demo/theme";
import { themeChoices } from "./src/lib/theme-options";
import app from "./vite.config";

const demo = resolve(import.meta.dirname, "src/demo");
const realEnv = resolve(import.meta.dirname, "src/lib/env.ts");
const outDir = resolve(import.meta.dirname, "../../docs/public/embeds/demo");

const demoEnv: Plugin = {
  name: "demo-env",
  enforce: "pre",
  async resolveId(source, importer, options) {
    // The demo's own modules take types and theme defaults from the real app
    if (!importer || importer.startsWith(demo)) return;

    const found = await this.resolve(source, importer, {
      ...options,
      skipSelf: true,
    });

    return found?.id === realEnv ? resolve(demo, "env.ts") : undefined;
  },
};

export default defineConfig({
  base: "/embeds/demo/",
  plugins: [
    demoEnv,
    {
      name: "theme-boot",
      transformIndexHtml: () => [
        {
          tag: "script",
          children: stageBootScript,
          injectTo: "head-prepend",
        },
        {
          tag: "script",
          children: themeBootScript({
            ...demoThemeOptions,
            themes: themeChoices,
          }),
          injectTo: "head-prepend",
        },
      ],
    },
    {
      // The server answers the folder with `index.html`
      name: "demo-index",
      apply: "build",
      closeBundle: () =>
        rename(resolve(outDir, "demo.html"), resolve(outDir, "index.html")),
    },
  ],
  build: {
    outDir,
    emptyOutDir: true,
    // Its polyfill fetches, which the page's content policy blocks
    modulePreload: { polyfill: false },
    rollupOptions: { input: resolve(import.meta.dirname, "demo.html") },
  },
  resolve: app.resolve,
});
