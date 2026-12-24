/**
 * The demo's theme, for its page and its boot script. Following the host takes
 * the docs site's theme and light or dark mode.
 */
import { themeOptions } from "../lib/theme-options";
import { storagePrefix } from "./words";

export const demoThemeOptions = {
  ...themeOptions,
  key: `${storagePrefix}theme`,
  followHost: true,
};
