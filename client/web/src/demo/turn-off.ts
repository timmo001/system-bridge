import { toast } from "@timmo001/groundwork-ui/gw-toast.ts";

import type * as Env from "../lib/env";
import { readOnly } from "./words";

const refuse = (event: Event) => {
  event.preventDefault();
  event.stopImmediatePropagation();
  toast(readOnly, { key: "read-only" });
};

/** Gives the reason on a click, in place of what the control does. */
export const turnOff = ((element: Element) => {
  element.addEventListener("click", refuse, { capture: true });
}) satisfies typeof Env.turnOff;
