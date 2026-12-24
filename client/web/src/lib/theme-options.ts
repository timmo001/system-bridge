import type { ThemeChoice } from "@timmo001/groundwork-tokens/page";

/** Where the page's theme is kept and what it starts as, for the app and its boot script. */
export const themeOptions = {
  key: "system-bridge:theme",
  defaultTheme: "bridge",
} as const;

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

/** Every theme offered, in the order the picker lists them. */
export const themeChoices: readonly (ThemeChoice & {
  readonly group: string | undefined;
})[] = families.flatMap(({ group, themes }) =>
  themes.map(([id, name, mode]) => ({ id, name, group, mode })),
);
