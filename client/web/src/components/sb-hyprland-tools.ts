import { AsyncResult } from "effect/reactivity";
import { css, html, LitElement, nothing } from "lit";
import { customElement, state } from "lit/decorators.js";

import "@timmo001/groundwork-ui/define/gw-alert.ts";
import "@timmo001/groundwork-ui/define/gw-button.ts";
import "@timmo001/groundwork-ui/define/gw-input.ts";
import "@timmo001/groundwork-ui/define/gw-select.ts";
import { selectValue } from "~/lib/select";
import { off } from "~/lib/off";
import { keyed } from "lit/directives/keyed.js";
import { shared } from "./shared-styles";
import { AtomController } from "~/lit-effect/atom-controller";
import {
  actionResult,
  HyprlandTool,
  hyprlandTool,
  registry,
} from "~/lib/atoms";

type ToolTag = HyprlandTool["_tag"];

interface ToolField {
  readonly name: string;
  readonly label: string;
  readonly placeholder: string;
  readonly number?: boolean;
  readonly code?: boolean;
}

interface ToolDefinition {
  readonly label: string;
  readonly fields: readonly ToolField[];
  readonly hint?: string;
  /** Only reads, so it runs where nothing else may. */
  readonly reads?: boolean;
}

const codeHint = "Needs Hyprland code turned on in the Desktop settings.";

const optionField: ToolField = {
  name: "name",
  label: "Option",
  placeholder: "general.border_size",
};

const tools: Readonly<Record<ToolTag, ToolDefinition>> = {
  getOption: { label: "Read an option", fields: [optionField], reads: true },
  setOption: {
    label: "Set an option",
    fields: [optionField, { name: "value", label: "Value", placeholder: "2" }],
    hint: "Until the config reloads.",
  },
  cursor: { label: "Cursor position", fields: [], reads: true },
  moveCursor: {
    label: "Move the cursor",
    fields: [
      { name: "x", label: "X", placeholder: "0", number: true },
      { name: "y", label: "Y", placeholder: "0", number: true },
    ],
  },
  log: { label: "Read the log", fields: [], reads: true },
  event: {
    label: "Send an event",
    fields: [{ name: "name", label: "Event", placeholder: "dock" }],
  },
  exec: {
    label: "Run a command",
    fields: [
      { name: "command", label: "Command", placeholder: "kitty", code: true },
    ],
    hint: codeHint,
  },
  raw: {
    label: "Run a dispatch",
    fields: [
      {
        name: "dispatch",
        label: "Dispatch",
        placeholder: 'hl.dsp.focus({ workspace = "1" })',
        code: true,
      },
    ],
    hint: `Written in Lua. ${codeHint}`,
  },
  eval: {
    label: "Run Lua",
    fields: [
      {
        name: "code",
        label: "Lua",
        placeholder: 'hl.notification.create({ text = "Hi" })',
        code: true,
      },
    ],
    hint: codeHint,
  },
};

const toolOptions = Object.entries(tools).map(([value, { label }]) => ({
  value,
  label,
}));

const isToolTag = (value: string): value is ToolTag =>
  Object.hasOwn(tools, value);

/** The request for a tool, from its form's fields. */
const toolRequest = (
  tag: ToolTag,
  form: HTMLFormElement,
): HyprlandTool | null => {
  const text = (name: string) => {
    const input = form.elements.namedItem(name);

    return input instanceof HTMLInputElement ? input.value.trim() : "";
  };

  switch (tag) {
    case "getOption":
      return HyprlandTool.getOption({ name: text("name") });
    case "setOption":
      return HyprlandTool.setOption({
        name: text("name"),
        value: text("value"),
      });
    case "cursor":
      return HyprlandTool.cursor();
    case "log":
      return HyprlandTool.log();
    case "moveCursor": {
      const x = Number(text("x"));
      const y = Number(text("y"));

      return Number.isInteger(x) && Number.isInteger(y)
        ? HyprlandTool.moveCursor({ x, y })
        : null;
    }

    case "event":
      return HyprlandTool.event({ name: text("name") });
    case "exec":
      return HyprlandTool.exec({ command: text("command") });
    case "raw":
      return HyprlandTool.raw({ dispatch: text("dispatch") });
    case "eval":
      return HyprlandTool.eval({ code: text("code") });
  }
};

const fieldInput = (field: ToolField) =>
  html`<gw-input
    class=${field.number ? "number" : "text"}
    size="small"
    label=${field.label}
    label-hidden
    name=${field.name}
    type=${field.number ? "number" : "text"}
    step=${field.number ? "1" : nothing}
    ?monospace=${field.code === true}
    required
    placeholder=${field.placeholder}
  ></gw-input>`;

/** Reads options, the cursor and the log, and runs actions, on Hyprland. */
@customElement("sb-hyprland-tools")
export class SbHyprlandTools extends LitElement {
  static override styles = [
    shared,
    css`
      :host {
        display: flex;
        flex-direction: column;
        gap: var(--gw-space-2);
      }

      form {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: var(--gw-space-2);
      }

      .text {
        flex: 1 1 10rem;
        min-width: 0;
      }

      .number {
        flex: 0 1 6rem;
      }

      pre {
        margin: 0;
        max-height: 16rem;
        padding: var(--gw-space-3);
        overflow: auto;
        font-size: var(--gw-font-size-xs);
        white-space: pre-wrap;
        word-break: break-word;
        background: var(--gw-color-surface-raised);
        border: 1px solid var(--gw-color-border-normal);
        border-radius: var(--gw-radius-m);
      }
    `,
  ];

  @state() private tool: ToolTag = "getOption";

  readonly #run = new AtomController(this, () => hyprlandTool);

  #onTool = (event: Event) => {
    const value = selectValue(event);

    if (isToolTag(value)) this.tool = value;
  };

  #onSubmit = (event: SubmitEvent) => {
    event.preventDefault();

    if (!(event.currentTarget instanceof HTMLFormElement)) return;

    const request = toolRequest(this.tool, event.currentTarget);

    if (request) registry.set(hyprlandTool, request);
  };

  override render() {
    const tool = tools[this.tool];
    const fields = tool.fields.map(fieldInput);
    const result = this.#run.value;
    const failure = actionResult(result, "");
    const output = AsyncResult.isSuccess(result) ? result.value : null;

    return html`
      <form @submit=${this.#onSubmit}>
        <gw-select
          label="Tool"
          label-hidden
          .options=${toolOptions}
          .value=${this.tool}
          @change=${this.#onTool}
        ></gw-select>
        ${fields}
        ${keyed(
          this.tool,
          html`<gw-button
            ${off(tool.reads !== true)}
            type="submit"
            size="small"
            appearance="filled"
            ?loading=${result.waiting}
          >
            Run
          </gw-button>`,
        )}
      </form>
      ${tool.hint ? html`<p class="muted small">${tool.hint}</p>` : nothing}
      ${
        failure?.success === false
          ? html`<gw-alert tone="danger">${failure.message}</gw-alert>`
          : nothing
      }
      ${output === null ? nothing : html`<pre>${output}</pre>`}
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "sb-hyprland-tools": SbHyprlandTools;
  }
}
