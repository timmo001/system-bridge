import { Schema } from "effect";

import { fixedConnection } from "./env";
import {
  assignIfDefined,
  getBoolParam,
  getIntParam,
  getStringParam,
  resolveTokenParam,
} from "./url-params";

const ConnectionSettings = Schema.Struct({
  host: Schema.String,
  port: Schema.Finite,
  ssl: Schema.Boolean,
  token: Schema.NullOr(Schema.String),
});

export interface ConnectionSettings extends Schema.Schema.Type<
  typeof ConnectionSettings
> {}

const decodeStoredSettings = Schema.decodeUnknownSync(
  Schema.fromJsonString(ConnectionSettings),
);

/**
 * Where to connect before anything is saved. A built client is served by
 * System Bridge itself, so it starts with the server it came from; the dev
 * server isn't System Bridge, so it starts with the usual local backend.
 */
const defaultConnectionSettings: ConnectionSettings = import.meta.env.DEV
  ? { host: "localhost", port: 9170, ssl: false, token: null }
  : {
      host: location.hostname,
      port:
        Number(location.port) || (location.protocol === "https:" ? 443 : 80),
      ssl: location.protocol === "https:",
      token: null,
    };

const STORAGE_KEY = "system-bridge-connection";

/**
 * Load connection settings from URL query parameters.
 * Returns partial settings (only params that were provided in URL),
 * or null if no connection params are present.
 */
function loadConnectionSettingsFromURL(): Partial<ConnectionSettings> | null {
  try {
    const params = new URLSearchParams(window.location.search);

    const settings: {
      -readonly [K in keyof ConnectionSettings]?: ConnectionSettings[K];
    } = {};

    assignIfDefined(settings, "host", getStringParam(params, "host"));
    assignIfDefined(settings, "port", getIntParam(params, "port"));
    assignIfDefined(settings, "ssl", getBoolParam(params, "ssl"));
    assignIfDefined(settings, "token", resolveTokenParam(params));

    return Object.keys(settings).length > 0 ? settings : null;
  } catch (error) {
    console.error("Error loading connection settings from URL", error);

    return null;
  }
}

/**
 * Takes the connection parameters off the address once they're saved, so the
 * token or pairing code isn't kept in the history or in a link someone
 * copies. The Android app and the computer open the client with them.
 */
function removeConnectionParams(): void {
  const url = new URL(window.location.href);

  for (const param of [
    "host",
    "port",
    "ssl",
    "token",
    "apiKey",
    "pair",
    "ip",
  ]) {
    url.searchParams.delete(param);
  }

  history.replaceState(history.state, "", url);
}

/**
 * A one-time pairing code in the address, from the computer opening the web
 * client or a pairing QR code, for the page to trade for its own key. In the
 * Android app the app pairs, so the page leaves it.
 */
let pairCode: string | null =
  globalThis.groundworkShell === undefined && fixedConnection === undefined
    ? new URLSearchParams(window.location.search).get("pair") || null
    : null;

/** The pairing code from the address, given once. */
export function takePairCode(): string | null {
  const code = pairCode;

  pairCode = null;

  return code;
}

export function loadConnectionSettings(): ConnectionSettings {
  if (fixedConnection !== undefined) return fixedConnection;

  // Priority 1: Check URL query parameters
  const urlSettings = loadConnectionSettingsFromURL();

  // A pairing link may carry no other parameters
  if (urlSettings === null && pairCode !== null) removeConnectionParams();

  if (urlSettings) {
    // Merge URL params with defaults, then save to localStorage
    const mergedSettings = { ...defaultConnectionSettings, ...urlSettings };
    saveConnectionSettings(mergedSettings);
    removeConnectionParams();

    return mergedSettings;
  }

  // Priority 2: Load from localStorage
  try {
    const stored = localStorage.getItem(STORAGE_KEY);

    if (stored) {
      return decodeStoredSettings(stored);
    }
  } catch (error) {
    console.error("Error loading connection settings from localStorage", error);
  }

  // Priority 3: Return defaults
  return defaultConnectionSettings;
}

export function saveConnectionSettings(settings: ConnectionSettings): void {
  if (fixedConnection !== undefined) return;

  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch (error) {
    console.error("Error saving connection settings to localStorage", error);
  }
}
