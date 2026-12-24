import type { HyprlandOption } from "@timmo001/effect-system-bridge";
import { css, html, LitElement, nothing } from "lit";
import { customElement, property } from "lit/decorators.js";
import { live } from "lit/directives/live.js";

import "@timmo001/groundwork-ui/define/gw-input.ts";
import "@timmo001/groundwork-ui/define/gw-segmented.ts";
import { selectValue } from "~/lib/select";
import { shared } from "./shared-styles";
import { AtomController } from "~/lit-effect/atom-controller";
import { actionResult, registry, setHyprlandOption } from "~/lib/atoms";
import { revertIfRefused } from "~/lib/revert-if-refused";
import { off } from "~/lib/off";

const toggleOptions = [
  { value: "on", label: "On" },
  { value: "off", label: "Off" },
] as const;

/** A Hyprland config option's switch, or field for a number. */
@customElement("sb-hyprland-option")
export class SbHyprlandOption extends LitElement {
  static override styles = [
    shared,
    css`
      :host {
        display: flex;
        flex-direction: column;
        align-items: flex-start;
        gap: var(--gw-space-1);
      }

      .number {
        width: 7rem;
      }
    `,
  ];

  @property({ attribute: false }) option: HyprlandOption | null = null;

  readonly #set = new AtomController(this, () =>
    setHyprlandOption(this.option?.name ?? ""),
  );

  #onToggle = (event: Event) => {
    if (this.option) {
      registry.set(
        setHyprlandOption(this.option.name),
        selectValue(event) === "on",
      );
    }
  };

  /** Sends once the field is left or Enter is pressed, not on every key. */
  #onNumber = (event: Event) => {
    if (!(event.target instanceof HTMLInputElement) || !this.option) {
      return;
    }

    const value = event.target.valueAsNumber;

    if (Number.isInteger(value) && value >= 0) {
      registry.set(setHyprlandOption(this.option.name), value);
    }
  };

  override render() {
    const option = this.option;

    if (!option) return nothing;

    const result = actionResult(this.#set.value, "");

    return html`
      ${
        option.type === "bool"
          ? html`<gw-segmented
              ${off()}
              label=${option.name}
              size="small"
              .options=${toggleOptions}
              .value=${revertIfRefused(option.bool ? "on" : "off", result)}
              @change=${this.#onToggle}
            ></gw-segmented>`
          : html`<gw-input
              ${off()}
              class="number"
              size="small"
              type="number"
              min="0"
              step="1"
              label=${option.name}
              label-hidden
              .value=${live(String(option.int ?? ""))}
              ?disabled=${this.#set.value.waiting}
              @change=${this.#onNumber}
            ></gw-input>`
      }
      ${
        result?.success === false
          ? html`<span class="error-text" role="alert">${result.message}</span>`
          : nothing
      }
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "sb-hyprland-option": SbHyprlandOption;
  }
}
