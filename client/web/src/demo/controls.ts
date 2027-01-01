/** Finds the Media page's own controls by their hooks, never their words. */
import type { Computer } from "./computer";
import { reportedPlayer } from "./held";
import { askedFor } from "./say";
import type { SharedChange } from "./shared";

/** Space kept around the controls, in pixels. */
const MARGIN = 24;

const find = (selector: string, root: ParentNode): HTMLElement | undefined => {
  const found = root.querySelector(selector);

  if (found instanceof HTMLElement) return found;

  for (const element of root.querySelectorAll("*")) {
    const inside = element.shadowRoot && find(selector, element.shadowRoot);

    if (inside) return inside;
  }

  return undefined;
};

/** An action's button, on the player card without another `player`'s id. */
const hook = (action: string, player = "") =>
  `gw-button[data-action="${action}"][data-player="${CSS.escape(player)}"]`;

/** The button itself, as `gw-button` draws it in its shadow root. */
const button = (actions: readonly string[], player?: string) => {
  const host = find(
    actions.map((action) => hook(action, player)).join(),
    document,
  );

  return host?.shadowRoot?.querySelector("button") ?? host;
};

const playing = ["PLAY", "PAUSE"];

export const playButton = () => button(playing);

/** Where a change belongs, when it has a control on screen. */
export const controlFor = (
  { event, request }: SharedChange,
  { media }: ReturnType<Computer["modules"]>,
): Element | undefined => {
  if (event !== "MEDIA_CONTROL") return undefined;

  const { action = "", player } = askedFor(request);
  const shown = player === reportedPlayer(media)?.id ? undefined : player;

  if (playing.includes(action)) return button(playing, shown);

  // The group, as its buttons are folded away until a mouse is over it
  return shown === undefined
    ? (find(hook(action), document)?.closest('[role="group"]') ?? undefined)
    : undefined;
};

/**
 * Scrolls the player's controls into view, answering where they ended up, or
 * `undefined` when they aren't on screen. Only this page scrolls:
 * `scrollIntoView` would move the page framing it too.
 */
export const showControls = (): number | undefined => {
  const top = playButton()?.getBoundingClientRect().top;
  const bottom = button(["VOLUME_UP"])?.getBoundingClientRect().bottom;

  if (top === undefined || bottom === undefined) return undefined;

  // The play button comes first where the frame is too short for both
  const over = Math.min(bottom + MARGIN - window.innerHeight, top - MARGIN);

  window.scrollTo({
    top: Math.max(0, window.scrollY + over),
    behavior: "instant",
  });

  return bottom + window.scrollY;
};
