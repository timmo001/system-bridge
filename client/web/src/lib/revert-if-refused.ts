import { live } from "lit/directives/live.js";

import type { actionResult } from "./atoms";

/**
 * A control's `.value` or `.checked` binding, written back over the pick once
 * the change fails. `value` is what the computer has, never the pick.
 */
export function revertIfRefused<A extends string | boolean>(
  value: A,
  result: ReturnType<typeof actionResult>,
) {
  // Not always live(): a reply can beat the new data and the pick would flicker
  return result?.success === false ? live(value) : value;
}
