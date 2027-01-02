import { mdiLanConnect } from "@mdi/js";
import { DirtyState } from "@timmo001/groundwork-ui/dirty.ts";
import { AsyncResult } from "effect/reactivity";
import { html, type PropertyValues } from "lit";
import { customElement, state } from "lit/decorators.js";

import { AtomController } from "~/lit-effect/atom-controller";
import { off } from "~/lib/off";
import {
  actionResult,
  connectionSettings,
  registry,
  testConnection,
} from "~/lib/atoms";

import { SbPage } from "./sb-page";

interface ConnectionForm {
  readonly host: string;
  readonly port: string;
  readonly ssl: boolean;
  readonly token: string;
}

type FormErrors = Partial<Record<keyof ConnectionForm, string>>;

const validate = (form: ConnectionForm): FormErrors => {
  const port = Number(form.port);

  return {
    ...(form.host.trim() === "" && { host: "Enter a host" }),
    ...(!(Number.isInteger(port) && port >= 1 && port <= 65535) && {
      port: "Enter a port from 1 to 65535",
    }),
    ...(form.token === "" && { token: "Enter the key" }),
  };
};

/** The connection this browser keeps, as the form shows it. */
const savedForm = (): ConnectionForm => {
  const current = registry.get(connectionSettings);

  return {
    host: current.host,
    port: String(current.port),
    ssl: current.ssl,
    token: current.token ?? "",
  };
};

/** Where to find System Bridge, and the key to use. */
@customElement("page-connection")
export class PageConnection extends SbPage {
  readonly #test = new AtomController(this, () => testConnection);

  @state() private form: ConnectionForm = {
    host: "",
    port: "",
    ssl: false,
    token: "",
  };

  @state() private errors: FormErrors = {};

  protected readonly pageTitle = "Connection";

  readonly #dirty = new DirtyState<ConnectionForm>({
    discard: () => {
      this.form = savedForm();
    },
  });

  /** What was last submitted, which is what a successful test kept. */
  #submitted: ConnectionForm | undefined;

  override connectedCallback(): void {
    super.connectedCallback();

    this.form = savedForm();
    this.#dirty.start(this.form);
  }

  override disconnectedCallback(): void {
    this.#dirty.dispose();
    super.disconnectedCallback();
  }

  protected override willUpdate(changed: PropertyValues): void {
    super.willUpdate(changed);

    const test = this.#test.value;

    if (
      this.#submitted !== undefined &&
      AsyncResult.isSuccess(test) &&
      !test.waiting
    ) {
      this.#dirty.start(this.#submitted);
      this.#submitted = undefined;
      this.#dirty.update(this.form);
    } else if (changed.has("form")) {
      this.#dirty.update(this.form);
    }
  }

  #set<K extends keyof ConnectionForm>(key: K, value: ConnectionForm[K]) {
    this.form = { ...this.form, [key]: value };
  }

  #onSubmit = (event: SubmitEvent) => {
    event.preventDefault();
    this.errors = validate(this.form);

    if (Object.keys(this.errors).length > 0) return;

    const { host, port, ssl, token } = this.form;

    this.#submitted = this.form;

    registry.set(testConnection, {
      settings: { host: host.trim(), port: Number(port), ssl, token },
      token,
    });
  };

  /** Text fields are named after their key in the form. */
  #onTextInput = (event: InputEvent) => {
    if (!(event.target instanceof HTMLInputElement)) return;

    const { name, value } = event.target;

    if (name === "host" || name === "port" || name === "token") {
      this.#set(name, value);
    }
  };

  #onSslChange = (event: Event) => {
    if (event.target instanceof HTMLInputElement) {
      this.#set("ssl", event.target.checked);
    }
  };

  #field(
    key: "host" | "port",
    label: string,
    hint: string,
    placeholder: string,
  ) {
    return html`
      <gw-input
        label=${label}
        name=${key}
        inputmode=${key === "port" ? "numeric" : ""}
        placeholder=${placeholder}
        autocomplete="off"
        hint=${hint}
        error=${this.errors[key] ?? ""}
        .value=${this.form[key]}
        @input=${this.#onTextInput}
      ></gw-input>
    `;
  }

  override render() {
    const testing = this.#test.value.waiting;

    return html`
      <div class="page narrow">
        ${this.renderHeader({
          heading: "Connection",
          description:
            "Where to find System Bridge, and the key to use. The settings are kept in this browser.",
          icon: mdiLanConnect,
        })}
        ${this.renderResult(
          actionResult(this.#test.value, "Connected to System Bridge."),
        )}
        <form ${off()} @submit=${this.#onSubmit} novalidate>
          <gw-card>
            <div class="stack">
              <div class="grid" style="--sb-grid-min: 14rem">
                ${this.#field(
                  "host",
                  "Host",
                  "The host name or IP address of the computer running System Bridge.",
                  "localhost",
                )}
                ${this.#field(
                  "port",
                  "Port",
                  "System Bridge listens on 9170 unless you've changed it.",
                  "9170",
                )}
              </div>
              <gw-setting-row
                heading="Use a secure connection"
                description="Turn on when System Bridge is behind HTTPS."
              >
                <gw-switch
                  label="Use a secure connection"
                  label-hidden
                  .checked=${this.form.ssl}
                  @change=${this.#onSslChange}
                ></gw-switch>
              </gw-setting-row>
              <gw-input
                label="Key"
                name="token"
                type="password"
                autocomplete="off"
                monospace
                reveal
                hint="Run system-bridge client key create on the computer, or make one under Devices where you're already connected."
                error=${this.errors.token ?? ""}
                .value=${this.form.token}
                @input=${this.#onTextInput}
              ></gw-input>
            </div>
            <div slot="footer" class="row" style="justify-content: flex-end">
              <gw-button type="submit" ?loading=${testing}>Connect</gw-button>
            </div>
          </gw-card>
        </form>
      </div>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "page-connection": PageConnection;
  }
}
