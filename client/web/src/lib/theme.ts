import type { GwThemePicker } from "@timmo001/groundwork-ui/gw-theme-picker.ts";
import { on } from "@timmo001/groundwork-ui/on.ts";
import {
  pageTheme,
  type ThemeChoice,
  type ThemeMode,
} from "@timmo001/groundwork-tokens/page";
import type { ThemeStore } from "@timmo001/groundwork-tokens/runtime";
import { Effect, Result } from "effect";
import { AtomRegistry } from "effect/reactivity";

import { registry, saveTheme, settings } from "./atoms";
import { themeOptions } from "./theme-options";

/**
 * Keeps an imported theme on the host, so every client of it gets the same
 * one. Loading waits for the first settings from the backend.
 */
const hostStore: ThemeStore = {
  // `pageTheme` loads straight away, while this module is still part of an
  // import cycle with `./atoms` (through `./mobile`), so wait a tick for
  // `registry` and `settings` to exist
  load: () =>
    Promise.resolve()
      .then(() => Effect.runPromise(AtomRegistry.getResult(registry, settings)))
      .then((current) =>
        current.theme === undefined || current.theme === ""
          ? null
          : current.theme,
      ),
  save: (text) => {
    registry.set(saveTheme, text);

    return Promise.resolve();
  },
  clear: () => {
    registry.set(saveTheme, "");

    return Promise.resolve();
  },
};

/**
 * The theme families offered, Bridge first, each theme by id, name and the
 * one mode it covers, if it has only one.
 */
const families = [
  { group: undefined, themes: [["bridge", "Bridge", undefined]] },
  {
    group: "Catppuccin",
    themes: [
      ["catppuccin-latte", "Latte", "light"],
      ["catppuccin-frappe", "Frappé", "dark"],
      ["catppuccin-macchiato", "Macchiato", "dark"],
      ["catppuccin-mocha", "Mocha", "dark"],
    ],
  },
  {
    group: "Tokyo Night",
    themes: [
      ["tokyo-night", "Night", undefined],
      ["tokyo-night-storm", "Storm", undefined],
      ["tokyo-night-moon", "Moon", undefined],
    ],
  },
] as const;

const themeChoices: readonly (ThemeChoice & {
  readonly group: string | undefined;
})[] = families.flatMap(({ group, themes }) =>
  themes.map(([id, name, mode]) => ({ id, name, group, mode })),
);

const page = pageTheme({
  ...themeOptions,
  themes: themeChoices,
  store: hostStore,
  // For the WebMCP theme tools, so an agent can pick any offered theme
  documents: async () => {
    const { parseTheme } = await import("@timmo001/groundwork-tokens/runtime");

    const documents = await Promise.all([
      import("@timmo001/groundwork-tokens/themes/bridge.json"),
      import("@timmo001/groundwork-tokens/themes/catppuccin-latte.json"),
      import("@timmo001/groundwork-tokens/themes/catppuccin-frappe.json"),
      import("@timmo001/groundwork-tokens/themes/catppuccin-macchiato.json"),
      import("@timmo001/groundwork-tokens/themes/catppuccin-mocha.json"),
      import("@timmo001/groundwork-tokens/themes/tokyo-night.json"),
      import("@timmo001/groundwork-tokens/themes/tokyo-night-storm.json"),
      import("@timmo001/groundwork-tokens/themes/tokyo-night-moon.json"),
    ]);

    return documents.flatMap(({ default: document }) => {
      // Decoded by the kit, whose Effect may differ from the app's
      const parsed = parseTheme(JSON.stringify(document));

      return Result.isSuccess(parsed) ? [parsed.success] : [];
    });
  },
});

const modes: readonly ThemeMode[] = ["auto", "light", "dark", "darker"];

/** Offers the phone's dynamic colour, inside the Android app. */
export const setAndroidTheme = page.setAndroidTheme;

/** The themes offered, by id and full name, for the command menu. */
export const themeList: readonly {
  readonly id: string;
  readonly label: string;
}[] = themeChoices.map(({ id, name, group }) => ({
  id,
  label: group === undefined ? name : `${group} ${name}`,
}));

/** Uses the theme `id`, as picking it in the theme picker does. */
export const setTheme = (id: string) => page.setTheme(id);

/** Switches to `mode`, if it's one the theme picker offers. */
export const setThemeMode = (mode: string) => {
  const known = modes.find((candidate) => candidate === mode);

  if (known !== undefined) page.setMode(known);
};

const choices = (custom: string | null, android: ThemeChoice | null) => [
  ...themeChoices.map(({ id, name, group }) => ({
    value: id,
    label: name,
    group,
  })),
  ...(android === null
    ? []
    : [{ value: android.id, label: android.name, group: "Phone" }]),
  ...(custom === null ? [] : [{ value: "custom", label: custom }]),
];

/** Keeps `picker` in step with the page's theme and applies what it picks. */
export const bindThemePicker = (picker: GwThemePicker) => {
  const sync = () => {
    const state = page.state();
    picker.mode = state.mode;
    picker.theme = state.theme;
    picker.themes = choices(state.custom, state.android);
  };

  sync();

  const stops = [
    page.subscribe(sync),
    on(picker, "mode", (event) => {
      const mode = modes.find((known) => known === event.detail.mode);

      if (mode !== undefined) {
        page.setMode(mode);
      }
    }),
    on(picker, "theme", (event) => page.setTheme(event.detail.id)),
    on(picker, "import", (event) => {
      void page.importTheme(event.detail.text).then((result) => {
        picker.status = result.ok
          ? result.misses.length === 0
            ? `Using ${result.name}`
            : `Using ${result.name}. Some colours miss their contrast target: ${result.misses.join(", ")}`
          : result.error;
      });
    }),
    on(picker, "reset", () => {
      page.reset();
      picker.status = "";
    }),
  ];

  return () => {
    for (const stop of stops) stop();
  };
};
