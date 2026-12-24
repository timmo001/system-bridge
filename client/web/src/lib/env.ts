/**
 * What the page takes from the browser around it. A demo build swaps this
 * module for `demo/env.ts`, so nothing a demo needs ships in the real app.
 */
import type { ConnectMobileOptions } from "@timmo001/groundwork-mobile/view";
import { Layer } from "effect";
import { FetchHttpClient, type HttpClient } from "effect/http";
import { KeyValueStore } from "effect/persistence";
import * as Socket from "effect/socket/Socket";

import pwaConfig from "../../pwa.config";
import type { ConnectionSettings } from "./connection-settings";
import { themeOptions as storedThemeOptions } from "./theme-options";
import { browserClientId } from "./utils";

/** What the connector opens the socket with. */
export const webSocket: Layer.Layer<Socket.WebSocketConstructor> =
  Socket.layerWebSocketConstructorGlobal;

/** What the backend's HTTP routes are called with. */
export const httpClient: Layer.Layer<HttpClient.HttpClient> =
  FetchHttpClient.layer;

/**
 * Where the page's preferences are kept: `localStorage`, or memory when it's
 * blocked, where even reading it throws.
 */
export const storage: Layer.Layer<KeyValueStore.KeyValueStore> = Layer.suspend(
  () => {
    try {
      const backing = globalThis.localStorage;

      return KeyValueStore.layerStorage(() => backing);
    } catch {
      return KeyValueStore.layerMemory;
    }
  },
);

/**
 * A connection to use as it is, so the address and `localStorage` are neither
 * read nor written for one.
 */
export const fixedConnection: ConnectionSettings | undefined = undefined;

/** The service worker, install and share target; none without it. */
export const pwa: ConnectMobileOptions["pwa"] = pwaConfig;

/** This install's own id, for pairing and push. */
export const clientId: () => string = browserClientId;

/** Whether the page looks for a newer version of itself to move onto. */
export const checksForUpdates = true;

/** Where the page's theme is kept, what it starts as and what it follows. */
export const themeOptions: {
  readonly key: string;
  readonly defaultTheme: string;
  readonly followHost?: boolean;
} = storedThemeOptions;

/** Whether an imported theme is kept on the computer, for all its clients. */
export const themeOnHost = true;

/** Whether the page's address is kept in the URL's #, such as `#/settings`. */
export const hashRouting = false;

/** The `sessionStorage` key scroll positions are kept under. */
export const scrollKey = "system-bridge-scroll";

/** Where the command menu keeps what was picked before; empty keeps nothing. */
export const commandHistoryKey = "system-bridge";

/** Where the JSON view keeps whether it wraps lines. */
export const jsonWrapKey = "system-bridge-json-wrap";

/** Why a control that's turned off is, where some are. */
export const readOnly: string | undefined = undefined;

/** Turns off a control that changes something the demo doesn't. */
export const turnOff: ((element: Element) => void) | undefined = undefined;
