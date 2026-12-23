import { live } from "lit/directives/live.js";

import type { actionResult } from "./atoms";

/**
 * A switch's `.value` binding, written back over the pick once the change fails.
 */
export function revertIfRefused(
  value: string,
  result: ReturnType<typeof actionResult>,
) {
  // Not always live(): a reply can beat the new data and the pick would flicker
  return result?.success === false ? live(value) : value;
}
