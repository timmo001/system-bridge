/**
 * Marks the controls that change something, so they can be turned off where
 * env.ts gives a reason. In the real app both leave everything as it is.
 */
import type { MenuItem } from "@timmo001/groundwork-ui/gw-menu-button.ts";
import { ref } from "lit/directives/ref.js";

import { readOnly, turnOff } from "./env";

// Lit calls one callback again with nothing as elements come and go
const apply =
  turnOff &&
  ((element?: Element) => {
    if (element) turnOff?.(element);
  });

/** Put in a control's or a form's tag. */
export const off = (when = true) => ref(when ? apply : undefined);

/** A menu's items, each disabled with the reason unless `works` passes it. */
export const offItems = (
  items: readonly MenuItem[],
  works: (item: MenuItem) => boolean = () => false,
): readonly MenuItem[] =>
  readOnly === undefined
    ? items
    : items.map((item) =>
        works(item) ? item : { ...item, disabled: true, description: readOnly },
      );
