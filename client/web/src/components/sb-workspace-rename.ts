import { css, html, LitElement, nothing, type PropertyValues } from "lit";
import { customElement, query } from "lit/decorators.js";
import { Atom } from "effect/reactivity";

import "@timmo001/groundwork-ui/define/gw-button.ts";
import "@timmo001/groundwork-ui/define/gw-dialog.ts";
import "@timmo001/groundwork-ui/define/gw-input.ts";
import type { GwDialog } from "@timmo001/groundwork-ui/gw-dialog.ts";
import { shared } from "./shared-styles";
import { AtomController } from "~/lit-effect/atom-controller";
import {
  registry,
  runRowAction,
  WorkspaceAction,
  workspaceAction,
} from "~/lib/atoms";

/** The workspace being renamed, with the name it had when asked. */
export const renamingWorkspace = Atom.make<{
  readonly id: string;
  readonly name: string;
} | null>(null);

/**
 * Asks for a workspace's new name, outside the table so what's typed stays as
 * the workspaces update.
 */
@customElement("sb-workspace-rename")
export class SbWorkspaceRename extends LitElement {
  static override styles = [
    shared,
    css`
      form {
        display: flex;
        flex-wrap: wrap;
        justify-content: flex-end;
        gap: var(--gw-space-2);
      }

      gw-input {
        flex-basis: 100%;
      }
    `,
  ];

  @query("input") private input?: HTMLInputElement;

  @query("gw-dialog") private dialog?: GwDialog;

  readonly #renaming = new AtomController(this, () => renamingWorkspace);

  #closed = () => {
    registry.set(renamingWorkspace, null);
  };

  // Closed before it goes, so the dialog gives the focus back
  #close = () => {
    this.dialog?.close();
  };

  #onRename = (event: SubmitEvent) => {
    event.preventDefault();

    const workspace = this.#renaming.value;

    if (!workspace || !(event.currentTarget instanceof HTMLFormElement)) return;

    const input = event.currentTarget.elements.namedItem("name");

    if (!(input instanceof HTMLInputElement)) return;

    runRowAction(
      "desktop",
      workspace.name,
      workspaceAction(workspace.id),
      WorkspaceAction.rename({ name: input.value.trim() }),
    );
    this.#close();
  };

  override disconnectedCallback() {
    this.#closed();
    super.disconnectedCallback();
  }

  override updated(_changed: PropertyValues) {
    // The dialog shows itself after this draws
    requestAnimationFrame(() => this.input?.select());
  }

  override render() {
    const workspace = this.#renaming.value;

    if (!workspace) return nothing;

    return html`<gw-dialog
      heading="Rename workspace"
      open
      @close=${this.#closed}
    >
      <form @submit=${this.#onRename}>
        <gw-input
          name="name"
          label="New name for ${workspace.name}"
          placeholder=${workspace.id}
          .value=${workspace.name}
        ></gw-input>
        <gw-button variant="neutral" appearance="plain" @click=${this.#close}>
          Cancel
        </gw-button>
        <gw-button type="submit" appearance="filled">Rename</gw-button>
      </form>
    </gw-dialog>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "sb-workspace-rename": SbWorkspaceRename;
  }
}
