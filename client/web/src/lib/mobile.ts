import {
  connectMobile,
  type Mobile,
  type MobilePushOptions,
  ShellShare,
} from "@timmo001/groundwork-mobile/view";
import { confirmLeave } from "@timmo001/groundwork-ui/dirty.ts";
import type { Share } from "@timmo001/groundwork-pwa/view";
import { Effect, Option, Schema } from "effect";
import { Atom } from "effect/reactivity";

import mobileConfig from "../../mobile.config";
import { registry } from "./atoms";
import { clientId, pwa } from "./env";
import { navigate } from "./router";
import { setAndroidTheme } from "./theme";
import { browserName } from "./utils";

const SHARE_KEY = "system-bridge-pending-share";

const decodeShare = Schema.decodeUnknownOption(
  Schema.fromJsonString(ShellShare),
);

/** The share kept from before a reload; none when storage is blocked. */
const keptShare = () => {
  try {
    return sessionStorage.getItem(SHARE_KEY);
  } catch {
    return null;
  }
};

/**
 * A share from another app, waiting for the page to say what to do with it.
 * It's kept for the tab's session too, so a reload while it waits, such as
 * the page updating as the app comes back into view, still asks.
 */
export const pendingShare = Atom.make<Share | null>(
  Option.getOrNull(decodeShare(keptShare())),
).pipe(Atom.keepAlive);

/** Sets the waiting share, or clears it once it's dealt with. */
export const setPendingShare = (share: Share | null) => {
  try {
    if (share === null) sessionStorage.removeItem(SHARE_KEY);
    else sessionStorage.setItem(SHARE_KEY, JSON.stringify(share));
  } catch {
    // Storage is blocked or full, so the share only waits while the page is open
  }

  registry.set(pendingShare, share);
};

/**
 * The page's connection to the Android app's shell, or to the PWA's pieces
 * outside it, so one client runs in both.
 */
export const mobile: Promise<Mobile> = connectMobile(mobileConfig, {
  pwa,
  onShare: setPendingShare,
  // A tapped push or a systembridge:// link, while the app is open. One for
  // another paired computer opens that computer's page instead
  onDeepLink: (url) => {
    if (new URL(url).origin === location.origin) navigate(url);
    else location.assign(url);
  },
  onAndroidTheme: (colors) => void setAndroidTheme(colors),
});

/**
 * Whether the page is inside the Android app, known at once: the shell puts
 * its bridge on the page before it loads.
 */
export const inApp = globalThis.groundworkShell !== undefined;

/**
 * Opens the app's computers page, where its computers are opened, edited,
 * removed and added. The app keeps their addresses and tokens, so in the
 * app it stands in for the connection page. Opening another computer there
 * replaces this page without the router knowing, so it asks first.
 */
export const openComputers = () =>
  void Promise.resolve(confirmLeave()).then(async (leave) => {
    if (!leave) return;

    const current = await mobile;

    await current.call("showPairing", Schema.Boolean);
  });

/** A computer paired with the app, as it lists them, never with its token. */
const Computer = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  url: Schema.String,
  /** The one the app has open, which is this page's. */
  current: Schema.Boolean,
});

export interface Computer extends Schema.Schema.Type<typeof Computer> {}

/** The computers paired with the app. */
export const pairedComputers = async (): Promise<readonly Computer[]> =>
  (await mobile).call("servers", Schema.Array(Computer));

const shareJson = Schema.encodeSync(Schema.toCodecJson(ShellShare));

/**
 * Sends a share on to another paired computer: the app opens it, and its
 * page asks what to do with the share.
 */
export const shareToComputer = async (
  id: string,
  share: Share,
): Promise<void> => {
  await (
    await mobile
  ).call("shareTo", Schema.Boolean, {
    id,
    share: shareJson(share),
  });
};

/** The connection, for components to read once it's made. */
export const mobileConnection = Atom.make(Effect.promise(() => mobile)).pipe(
  Atom.keepAlive,
);

/** The app's own client: its install and the phone's model, such as "Pixel 9". */
const AppClient = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  platform: Schema.Literal("android"),
});

/**
 * This install, so it has one push subscription and one name. The Android
 * app names it, as the page can't read the phone's model; a browser keeps
 * its own.
 */
export const pushClient = async (
  current: Mobile,
): Promise<MobilePushOptions["client"]> => {
  if (current.shell) return current.call("client", AppClient);

  return { id: clientId(), name: browserName(), platform: "web" };
};
