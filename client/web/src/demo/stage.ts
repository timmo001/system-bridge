/**
 * Joins the docs landing page's stage, when the demo is framed on one. What's
 * changed here is passed on, and what's changed in another frame lands here.
 */
import { joinStage } from "@timmo001/groundwork-tokens/stage";

import type { Payload } from "./held";
import { controlFor, playButton, showControls } from "./controls";
import { say } from "./say";
import { shareComputer, type Shared } from "./shared";

/** How often to look for the controls, and how many times before giving up. */
const LOOK_EVERY = 100;
const LOOKS = 50;

const pause = (time: number) =>
  new Promise<void>((done) => setTimeout(done, time));

/** Whether a page with no player to wait for is on screen. */
const elsewhere = () =>
  !location.hash.startsWith("#/media") &&
  Boolean(document.querySelector("sb-app")?.shadowRoot?.childElementCount);

/** Brings the controls into view, and answers once they've stopped moving. */
const settled = async () => {
  let before: number | undefined;

  for (let look = 0; look < LOOKS; look++) {
    const now = showControls();

    if (now === undefined ? elsewhere() : now === before) return;

    before = now;
    await pause(LOOK_EVERY);
  }
};

/** The computer the stage's frames share, or `undefined` off a stage. */
export const joinShared = (): Shared | undefined => {
  let shared: Shared | undefined;

  const stage = joinStage<Payload>({
    apply: async (change, { at }) => {
      const applied = shared?.apply(change, at);

      if (shared === undefined || applied === undefined) return undefined;

      // Once the page has drawn it
      await pause(LOOK_EVERY);

      return controlFor(applied, shared.computer.modules());
    },
    first: playButton,
  });

  if (stage === undefined) return undefined;

  const lessMotion = matchMedia("(prefers-reduced-motion: reduce)");

  const { computer } = (shared = shareComputer({
    start: stage.start,
    still: () => lessMotion.matches,
    tell: (change, at) =>
      stage.changed(change, say(change, computer.modules(), stage.name), at),
  }));

  void settled().then(() => {
    stage.ready();
    window.addEventListener("resize", showControls);
  });

  return shared;
};
