import type { OptionItem } from "@timmo001/groundwork-ui/gw-option-list.ts";
import { html, LitElement } from "lit";
import { customElement, property } from "lit/decorators.js";

import "@timmo001/groundwork-ui/define/gw-select.ts";
import { selectValue } from "~/lib/select";
import { AtomController } from "~/lit-effect/atom-controller";
import { actionResult, registry, setHyprlandSubmap } from "~/lib/atoms";
import { revertIfRefused } from "~/lib/revert-if-refused";
import { off } from "~/lib/off";

/** Picks Hyprland's submap. A failure shows in the page's `sb-action-alert`. */
@customElement("sb-hyprland-submap")
export class SbHyprlandSubmap extends LitElement {
  /** The active submap, empty for the default. */
  @property() submap = "";

  @property({ attribute: false }) options: readonly OptionItem[] = [];

  readonly #set = new AtomController(this, () => setHyprlandSubmap);

  #onChange = (event: Event) => {
    registry.set(setHyprlandSubmap, selectValue(event));
  };

  override render() {
    return html`<gw-select
      ${off()}
      label="Submap"
      label-hidden
      size="small"
      .options=${this.options}
      .value=${revertIfRefused(this.submap, actionResult(this.#set.value, ""))}
      @change=${this.#onChange}
    ></gw-select>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "sb-hyprland-submap": SbHyprlandSubmap;
  }
}
