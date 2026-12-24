import {
  mdiEyeOffOutline,
  mdiEyeOutline,
  mdiToggleSwitchOutline,
} from "@mdi/js";
import { OmarchyAction } from "@timmo001/effect-system-bridge";

import type { MenuItem } from "@timmo001/groundwork-ui/gw-menu-button.ts";
import { omarchyMenu, omarchyPanel, registry } from "~/lib/atoms";
import { rowMenuChoice } from "~/lib/select";
import { offItems } from "~/lib/off";

const open: MenuItem = { value: "open", label: "Open", icon: mdiEyeOutline };

const toggle: MenuItem = {
  value: "toggle",
  label: "Toggle",
  icon: mdiToggleSwitchOutline,
};

// Closing the menu closes whichever route is open, so it's on the card
const menuItems: readonly MenuItem[] = [open, toggle];

const panelItems: readonly MenuItem[] = [
  open,
  { value: "close", label: "Close", icon: mdiEyeOffOutline },
  toggle,
];

/** A row's menu to open or toggle the Omarchy menu at its route. */
export const omarchyRouteMenu = () => offItems(menuItems);

/** A row's menu to open, close or toggle its Omarchy shell panel. */
export const omarchyPanelMenu = () => offItems(panelItems);

/** Runs the chosen action. Failures show in `sb-action-alert`. */
export const onOmarchyMenu = (kind: "menu" | "panel") => (event: Event) => {
  const { row, item } = rowMenuChoice(event);

  const action = OmarchyAction.literals.find((literal) => literal === item);

  if (action) {
    registry.set((kind === "menu" ? omarchyMenu : omarchyPanel)(row), action);
  }
};
