/**
 * The demo's side of `../lib/env.ts`: the made-up computer, and nothing kept
 * for good. `vite.demo.config.ts` swaps it in.
 */
import { Layer } from "effect";
import { HttpClient } from "effect/http";
import * as Socket from "effect/socket/Socket";

import type * as Env from "../lib/env";
import { startComputer } from "./computer";
import { fakeHttp } from "./http";
import { fakeSocket } from "./socket";
import { joinShared } from "./stage";
import { demoStorage } from "./storage";
import { demoThemeOptions } from "./theme";
import * as words from "./words";

export { turnOff } from "./turn-off";

const shared = joinShared();
const computer = shared?.computer ?? startComputer();

export const webSocket = Layer.succeed(Socket.WebSocketConstructor, () =>
  fakeSocket(computer, { shared }),
) satisfies typeof Env.webSocket;

export const httpClient = Layer.succeed(
  HttpClient.HttpClient,
  fakeHttp(computer),
) satisfies typeof Env.httpClient;

export const storage = demoStorage satisfies typeof Env.storage;

export const fixedConnection = {
  host: "workstation.example.test",
  port: 9170,
  ssl: true,
  token: "demo",
} satisfies typeof Env.fixedConnection;

export const pwa = undefined satisfies typeof Env.pwa;

export const clientId = (() => "demo") satisfies typeof Env.clientId;

export const checksForUpdates = false satisfies boolean;

export const themeOptions = demoThemeOptions satisfies typeof Env.themeOptions;

export const themeOnHost = false satisfies boolean;

export const hashRouting = true satisfies boolean;

export const scrollKey = `${words.storagePrefix}scroll` satisfies string;

export const commandHistoryKey = "" satisfies string;

export const jsonWrapKey = `${words.storagePrefix}json-wrap` satisfies string;

export const readOnly = words.readOnly satisfies typeof Env.readOnly;
