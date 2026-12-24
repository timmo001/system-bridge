import "@timmo001/groundwork-ui/define/gw-app-bar.ts";
import "@timmo001/groundwork-ui/define/gw-banner.ts";
import "@timmo001/groundwork-ui/define/gw-button.ts";
import "@timmo001/groundwork-ui/define/gw-chip.ts";
import "@timmo001/groundwork-ui/define/gw-command-button.ts";
import "@timmo001/groundwork-ui/define/gw-command-menu.ts";
import "@timmo001/groundwork-ui/define/gw-install-banner.ts";
import "@timmo001/groundwork-ui/define/gw-menu-button.ts";
import {
  mdiBookOpenVariant,
  mdiDevices,
  mdiDotsVertical,
  mdiPaletteOutline,
  mdiServerNetwork,
} from "@mdi/js";
import { MediaAction, type ModuleName } from "@timmo001/effect-system-bridge";
import { Option, Schema } from "effect";
import { AsyncResult } from "effect/reactivity";
import { css, html, LitElement, nothing } from "lit";
import { customElement, state } from "lit/decorators.js";

import "./styles/tokens.css";
import "./components/sb-share-dialog";
import { shared } from "./components/shared-styles";
import { AtomController } from "~/lit-effect/atom-controller";
import {
  connectionSettings,
  connectionStatus,
  latestModuleData,
  mediaControl,
  registry,
} from "./lib/atoms";
import { commandHistoryKey } from "./lib/env";
import { menuValue } from "./lib/select";
import { watchInstall } from "./lib/install";
import { DOCS_URL } from "./lib/links";
import { type NavItem, navigation } from "./lib/navigation";
import { currentLocation, href, type Location, navigate } from "./lib/router";
import {
  linkOptions,
  needsYouCount,
  type SearchLinks,
  type SearchPage,
  searchChips,
  searchOptions,
} from "./lib/search";
import { visitPage } from "./lib/shortcuts";
// Applies the stored theme and registers its WebMCP tools on every page
import { setTheme, setThemeMode, themeList } from "./lib/theme";
// Connects to the Android app's shell, or the PWA's pieces outside it
import { inApp, mobileConnection, openComputers } from "./lib/mobile";
import { update, versionStale, watchForUpdates } from "./lib/update";
import { registerPageTools } from "./lib/webmcp";
import "./pages/page-connection";
import "./pages/page-module";
import "./pages/page-not-found";
import "./pages/page-overview";
import "./pages/page-remote";
import "./pages/page-settings";
import "./pages/page-settings-appearance";
import "./pages/page-settings-devices";
import "./pages/page-whats-new";

/**
 * Every page, for the command menu in the header, which is the app's
 * navigation, grouped by area. The Android app keeps its computers' addresses
 * and tokens itself, so it has no connection page.
 */
const jumpItems: readonly (NavItem & { readonly section: string })[] =
  navigation.flatMap((section) =>
    section.items
      .filter((item) => !(inApp && item.href === href("connection")))
      .map((item) => ({ ...item, section: section.label })),
  );

const searchPages: readonly SearchPage[] = jumpItems.map(
  ({ id, label, icon, href: page, section }) => ({
    id,
    label,
    icon,
    href: page,
    section,
  }),
);

const searchLinks: SearchLinks = {
  module: (module: ModuleName, q?: string) =>
    href("module", {
      params: { module },
      ...(q !== undefined && q !== "" && { search: { q } }),
    }),
};

const isMediaAction = Schema.is(MediaAction);

/** Does what a command menu option's value says: `go:`, `ext:` or `act:`. */
const runCommand = (value: string) => {
  const [kind = "", ...rest] = value.split(":");
  const target = rest.join(":");

  if (kind === "go") {
    navigate(target);

    return;
  }

  if (kind === "ext") {
    window.open(target, "_blank", "noopener,noreferrer");

    return;
  }

  const [action = "", ...args] = target.split(":");
  const [control = "", ...player] = args;

  if (action === "theme") setTheme(args.join(":"));
  else if (action === "mode") setThemeMode(args.join(":"));
  else if (action === "computers") openComputers();
  else if (action === "media" && isMediaAction(control)) {
    registry.set(mediaControl, { action: control, player: player.join(":") });
  }
};

registerPageTools();

watchForUpdates();

watchInstall();

const renderPage = (location: Location) => {
  switch (location.name) {
    case "overview":
      return html`<page-overview></page-overview>`;
    case "module":
      return html`<page-module .location=${location}></page-module>`;
    case "connection":
      // In the app, its computers page stands in for it
      if (inApp) {
        openComputers();

        return nothing;
      }

      return html`<page-connection></page-connection>`;
    case "remote":
      return html`<page-remote></page-remote>`;
    case "settings":
      return html`<page-settings></page-settings>`;
    case "settingsAppearance":
      return html`<page-settings-appearance></page-settings-appearance>`;
    case "settingsDevices":
      return html`<page-settings-devices></page-settings-devices>`;
    case "whatsNew":
      return html`<page-whats-new></page-whats-new>`;
    case "notFound":
      return html`<page-not-found .path=${location.path}></page-not-found>`;
  }
};

/**
 * Where the header's end buttons go on a narrow screen. The app bar could fold
 * them itself, but follows their links without the router seeing, which loads
 * the page again.
 */
const moreItems = [
  { value: "devices", label: "Devices", icon: mdiDevices },
  { value: "appearance", label: "Appearance", icon: mdiPaletteOutline },
  { value: "docs", label: "Documentation", icon: mdiBookOpenVariant },
];

/**
 * The app: a header, whose searchable select is the navigation, and the page
 * the URL points at.
 */
@customElement("sb-app")
export class SbApp extends LitElement {
  static override styles = [
    shared,
    css`
      :host {
        display: grid;
        grid-template-columns: minmax(0, 1fr);
        grid-template-rows: auto auto 1fr;
        min-height: 100dvh;
      }

      .banners {
        display: grid;
      }

      gw-app-bar {
        --gw-content-width: var(--sb-content-width);
      }

      .brand {
        display: flex;
        align-items: center;
        gap: var(--gw-space-2);
        min-height: 2.5rem;
        font-weight: var(--gw-font-weight-strong);
        color: inherit;
        text-decoration: none;
        white-space: nowrap;
      }

      /* The logo is wider than tall in a square image, so crop the space
         above and below it */
      .brand .logo {
        width: 2.75rem;
        height: 1.5rem;
        object-fit: cover;
      }

      gw-command-button {
        flex: 0 1 26rem;
        min-width: 0;
        margin-inline: var(--gw-space-4) auto;
      }

      /* The connection's status as a dot, sized like the icon buttons
         beside it; its address is in its name and tooltip */
      .status {
        display: inline-grid;
        place-items: center;
        width: 2.5rem;
        height: 2.5rem;
        border-radius: var(--gw-radius-pill);
        transition: background-color var(--gw-motion-fast)
          var(--gw-motion-easing);
      }

      .status:hover {
        background: var(--gw-color-fill-neutral-hovered);
      }

      .status:focus-visible {
        outline: var(--gw-focus-width) solid var(--gw-color-focus);
        outline-offset: var(--gw-focus-offset);
      }

      .busy {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        min-height: 2.5rem;
        text-decoration: none;
        border-radius: var(--gw-radius-pill);
      }

      .busy:focus-visible {
        outline: var(--gw-focus-width) solid var(--gw-color-focus);
        outline-offset: var(--gw-focus-offset);
      }

      .more {
        display: none;
      }

      main {
        min-width: 0;
        padding: var(--gw-space-6) var(--sb-gutter) var(--gw-space-12);
      }

      @media (max-width: 64rem) {
        gw-command-button {
          margin-inline-start: 0;
        }
      }

      @media (max-width: 48rem) {
        gw-app-bar::part(brand) {
          min-width: 2.75rem;
        }

        /* Out of sight, still the home link's name */
        .brand span {
          position: absolute;
          width: 1px;
          height: 1px;
          overflow: hidden;
          clip-path: inset(50%);
        }

        /* No room for the shortcut or chevron beside the page's name, which
           is never squeezed short */
        gw-command-button {
          --gw-command-button-gap: var(--gw-space-1);
          min-width: max-content;
          margin-inline-start: 0;
        }

        gw-command-button::part(key),
        gw-command-button::part(chevron) {
          display: none;
        }
      }

      @media (max-width: 30rem) {
        .wide {
          display: none;
        }

        .more {
          display: inline-block;
        }
      }

      /* Too narrow for the page's name, which its heading gives anyway, so
         leave the icon and count rather than cut it short. Still read out */
      @media (max-width: 24rem) {
        gw-command-button {
          min-width: 5.5rem;
        }

        gw-command-button::part(label) {
          position: absolute;
          width: 1px;
          height: 1px;
          overflow: hidden;
          clip-path: inset(50%);
        }
      }
    `,
  ];

  readonly #location = new AtomController(this, () => currentLocation);

  readonly #status = new AtomController(this, () => connectionStatus);

  readonly #settings = new AtomController(this, () => connectionSettings);

  readonly #stale = new AtomController(this, () => versionStale);

  readonly #mobile = new AtomController(this, () => mobileConnection);

  readonly #data = new AtomController(this, () => latestModuleData);

  @state() private query = "";

  /** The last page counted towards the app's shortcuts, so each visit counts once. */
  #visited: string | undefined;

  #onMore = (event: Event) => {
    switch (menuValue(event)) {
      case "devices":
        navigate(href("settingsDevices"));
        break;
      case "appearance":
        navigate(href("settingsAppearance"));
        break;
      case "docs":
        window.open(DOCS_URL, "_blank", "noopener,noreferrer");
        break;
    }
  };

  #onPick = (event: CustomEvent<{ readonly value: string }>) => {
    runCommand(event.detail.value);
  };

  #onSearch = (event: CustomEvent<{ readonly query: string }>) => {
    this.query = event.detail.query;
  };

  /**
   * In the Android app, a button that opens the app's own computers page,
   * where they're opened, edited, removed and added.
   */
  #renderComputers() {
    if (!inApp) return nothing;

    return html`<gw-button
      slot="actions"
      variant="neutral"
      appearance="plain"
      labels="hide"
      icon=${mdiServerNetwork}
      @click=${openComputers}
      >Computers</gw-button
    >`;
  }

  /**
   * The connection's status, opening the connection page. Not in the app,
   * where its computers page does that, and a computer it can't reach gets
   * the app's offline page.
   */
  #renderStatus() {
    if (inApp) return nothing;

    const { isConnected, error } = this.#status.value;
    const { host, port } = this.#settings.value;

    const [kind, label] = isConnected
      ? ["success", `Connected to ${host}:${port}`]
      : error === null
        ? ["warning", `Connecting to ${host}:${port}`]
        : ["danger", `Not connected: ${error}`];

    return html`
      <a
        class="status"
        href=${href("connection")}
        title=${label}
        aria-label=${`${label}. Connection settings`}
      >
        <gw-dot tone=${kind}></gw-dot>
      </a>
    `;
  }

  /**
   * What the services providers say is busy, such as a backup, opening the
   * Services page. Only shown while something is.
   */
  #renderBusy() {
    const busy = this.#data.value.services?.busy ?? [];

    if (busy.length === 0) return nothing;

    const labels = busy.map((entry) => entry.label).join(", ");

    return html`<a
      slot="actions"
      class="busy"
      href=${href("module", { params: { module: "services" } })}
      title="Busy: ${labels}"
      aria-label="Busy: ${labels}. Services"
    >
      <gw-chip size="small" tone="accent"
        >${busy.length === 1 ? "Busy" : `Busy · ${busy.length}`}</gw-chip
      >
    </a>`;
  }

  protected override updated(): void {
    const active = jumpItems.find((item) => item.matches(this.#location.value));

    if (active === undefined || active.href === this.#visited) return;

    this.#visited = active.href;
    visitPage(active);
  }

  override render() {
    const location = this.#location.value;

    const active = jumpItems.find((item) => item.matches(location));

    const modules = this.#data.value;
    const { host, port } = this.#settings.value;

    const data = {
      pages: searchPages,
      modules,
      address: inApp ? undefined : `${host}:${port}`,
      inApp,
      themes: themeList,
    };

    const options = [
      ...linkOptions(this.query, data, searchLinks),
      ...searchOptions(data, searchLinks, active?.id),
    ];

    const needsYou = needsYouCount(modules);

    return html`
      <div class="banners">
        <!-- A page from another version than the backend's, such as one the
             browser kept from before System Bridge was updated -->
        <gw-banner tone="warning" urgent ?open=${this.#stale.value}>
          <p>System Bridge was updated. Reload to use the new version.</p>
          <gw-button slot="actions" size="small" @click=${update.reload}
            >Reload</gw-button
          >
        </gw-banner>
        <!-- The offer to install System Bridge as an app, until it's turned
             down once; then only the Devices page offers it -->
        <gw-install-banner
          storage-key="system-bridge:install-dismissed"
          message="Install System Bridge to open it in its own window, like any other app."
          .pwa=${Option.getOrUndefined(AsyncResult.value(this.#mobile.value))?.pwa}
        ></gw-install-banner>
      </div>
      <gw-app-bar>
        <a slot="brand" class="brand" href=${href("overview")}>
          <img
            class="logo"
            src="${import.meta.env.BASE_URL}icon.svg"
            alt=""
            width="44"
            height="24"
          />
          <span>System Bridge</span>
        </a>
        <gw-command-button
          slot="actions"
          menu="commands"
          label=${active?.label ?? "Go to…"}
          icon=${active?.icon ?? nothing}
          >${
            needsYou === 0
              ? nothing
              : html`<gw-chip
                  size="xs"
                  tone="danger"
                  title=${
                    needsYou === 1
                      ? "1 thing needs you"
                      : `${needsYou} things need you`
                  }
                  >${needsYou}</gw-chip
                >`
          }</gw-command-button
        >
        <gw-command-menu
          slot="actions"
          id="commands"
          label="Go to"
          placeholder="Search pages, devices, processes and actions"
          history-key=${commandHistoryKey}
          .options=${options}
          .chips=${searchChips}
          value=${active === undefined ? "" : `go:${active.href}`}
          @pick=${this.#onPick}
          @search=${this.#onSearch}
        ></gw-command-menu>
        ${this.#renderBusy()}
        <span slot="actions">${this.#renderStatus()}</span>
        ${this.#renderComputers()}
        <gw-button
          slot="actions"
          class="wide"
          variant="neutral"
          appearance="plain"
          labels="hide"
          icon=${mdiDevices}
          href=${href("settingsDevices")}
          >Devices</gw-button
        >
        <gw-button
          slot="actions"
          class="wide"
          variant="neutral"
          appearance="plain"
          labels="hide"
          icon=${mdiPaletteOutline}
          href=${href("settingsAppearance")}
          >Appearance</gw-button
        >
        <gw-button
          slot="actions"
          class="wide"
          variant="neutral"
          appearance="plain"
          labels="hide"
          icon=${mdiBookOpenVariant}
          ><a href=${DOCS_URL} target="_blank" rel="noopener noreferrer"
            >Documentation</a
          ></gw-button
        >
        <gw-menu-button
          slot="actions"
          class="more"
          labels="hide"
          appearance="plain"
          label="More"
          .icon=${mdiDotsVertical}
          .items=${moreItems}
          @select=${this.#onMore}
        ></gw-menu-button>
      </gw-app-bar>
      <main>${renderPage(location)}</main>
      <sb-share-dialog></sb-share-dialog>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "sb-app": SbApp;
  }
}
