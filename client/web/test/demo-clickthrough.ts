/**
 * Clicks through the built demo in a headless Chrome at a desktop's and a
 * phone's size, failing on a page error, a request that leaves the demo's
 * files, a control that's on and shouldn't be, or a change that outlives a
 * reload. Build the demo first; `mise run demo:test` does both.
 */
import { extname, join, resolve } from "node:path";

import { BunRuntime, BunServices } from "@effect/platform-bun";
import { ModuleName } from "@timmo001/effect-system-bridge";
import { Console, Data, Effect, FileSystem, Schedule, Schema } from "effect";

import { readOnly } from "../src/demo/words";

const demo = resolve(import.meta.dirname, "../../../docs/public/embeds/demo");

const base = "/embeds/demo/";

const contentTypes = new Map([
  [".css", "text/css"],
  [".html", "text/html"],
  [".js", "text/javascript"],
  [".png", "image/png"],
  [".svg", "image/svg+xml"],
]);

const sizes = [
  { width: 1280, height: 900 },
  { width: 390, height: 844 },
];

const pages = [
  "",
  ...ModuleName.literals,
  "connection",
  "remote",
  "settings",
  "settings/appearance",
  "settings/devices",
  "whats-new",
];

/**
 * The controls that may be on, by the element whose shadow root they're in.
 * Anything else that's on is a way to change the computer, so a new control
 * belongs here only when it changes what's shown or the demo holds the change.
 */
const working: readonly (readonly [host: string, name: RegExp])[] = [
  // Only change what's shown, or the page's own preferences
  ["gw-app-bar", /^/],
  ["gw-command-button", /^/],
  ["gw-command-menu", /^/],
  ["gw-copy", /^/],
  ["gw-option-list", /^/],
  ["gw-row", /^/],
  ["gw-theme-gallery", /^/],
  ["gw-theme-picker", /^/],
  ["sb-app", /^/],
  ["sb-history-export", /^/],
  ["sb-table", /^($|[A-Z][A-Za-z ]*$|Actions: |Search )/],
  ["sb-timeseries", /^Time range/],
  ["page-module", /^(View|Remote)$/],
  ["page-remote", /^(Commands settings|Get from the computer)$/],
  ["page-settings-discord", /^Developer Portal$/],
  // Only the tools that read something can be run
  ["sb-hyprland-tools", /^(Option|Run|Tool)$/],
  // Held in the page's memory
  ["page-media", /^(Mute|Pause|Play|Player|Repeat|Show|Shuffle|Volume)\b/],
  ["page-overview", /^(Pause|Play|Player)\b/],
  [
    "page-settings",
    /^(Log level|Save|Show in the system tray|Start automatically)$/,
  ],
  ["page-settings-cameras", /^Take pictures$/],
  [
    "page-settings-desktop",
    /^(Report window titles|Run commands, dispatches and Lua)/,
  ],
  ["page-settings-disks", /^Report \//],
  ["sb-audio-device", /^(Make default$|Mute |Volume for )/],
  ["sb-audio-main", /^(Default (input|output)$|Mute |Volume for )/],
  ["sb-bluetooth-power", /^Bluetooth$/],
  ["sb-display-controls", /^(Brightness|Power)$/],
  ["sb-system-power", /^(Keep awake|Power profile)$/],
];

/** The menus of actions, one from each table, which open so people can see them. */
const menus = [
  {
    page: "bluetooth",
    button: `all("gw-menu-button").find((button) => button.getRootNode().host?.localName === "sb-bluetooth-actions" && shown(button))`,
    on: /^(Dis)?[Cc]onnect$/,
  },
  { page: "desktop", button: `named("button", "Actions: firefox")` },
  { page: "desktop", button: `named("button", "Actions: 1")` },
  { page: "desktop", button: `named("button", "Actions: Capture")` },
  { page: "desktop", button: `named("button", "Actions: Network")` },
  // Its figures change, which mustn't close the menu
  {
    page: "processes",
    button: `named("button", "Actions: firefox")`,
    stays: `squash(text(all("tbody")[0]))`,
  },
];

class ClickThroughError extends Data.TaggedError("ClickThroughError")<{
  readonly message: string;
}> {}

/** What Chrome reports, as far as the checks read it. */
const RequestSent = Schema.Struct({
  data: Schema.Struct({ request: Schema.Struct({ url: Schema.String }) }),
});

const LogEntry = Schema.Struct({
  data: Schema.Struct({
    entry: Schema.Struct({ level: Schema.String, text: Schema.String }),
  }),
});

const Thrown = Schema.Struct({ data: Schema.Unknown });

const Controls = Schema.Array(
  Schema.Struct({
    host: Schema.String,
    element: Schema.String,
    name: Schema.String,
    off: Schema.Boolean,
  }),
);

const MenuItems = Schema.Array(
  Schema.Struct({ name: Schema.String, off: Schema.Boolean }),
);

/** The demo's files, as the docs site serves them, and nothing else. */
const server = Effect.gen(function* () {
  const fs = yield* FileSystem.FileSystem;
  const files = new Map<string, Blob>();

  for (const name of yield* fs.readDirectory(demo, { recursive: true })) {
    const path = join(demo, name);

    if ((yield* fs.stat(path)).type !== "File") continue;

    files.set(
      name,
      new Blob([Uint8Array.from(yield* fs.readFile(path))], {
        type: contentTypes.get(extname(name)) ?? "",
      }),
    );
  }

  return yield* Effect.acquireRelease(
    Effect.sync(() =>
      Bun.serve({
        hostname: "127.0.0.1",
        port: 0,
        fetch: (request) => {
          const { pathname } = new URL(request.url);

          const file = pathname.startsWith(base)
            ? files.get(pathname.slice(base.length) || "index.html")
            : undefined;

          return file === undefined
            ? new Response(null, { status: 404 })
            : new Response(file);
        },
      }),
    ),
    (running) => Effect.promise(() => running.stop(true)),
  );
});

/** Reaching into shadow roots, and naming a control as a person would. */
const helpers = `
const all = (selector, root = document) => [
  ...root.querySelectorAll(selector),
  ...[...root.querySelectorAll("*")].flatMap((element) =>
    element.shadowRoot ? all(selector, element.shadowRoot) : []),
];
const text = (node) => !node ? "" : node.nodeType === 3 ? node.textContent
  : node.nodeName === "STYLE" ? ""
  : [...(node.shadowRoot?.childNodes ?? []), ...node.childNodes].map(text).join(" ");
const up = (node) => node.parentNode ?? node.host;
const squash = (value) => value.replace(/\\s+/g, " ").trim();
const name = (element) => squash(element.getAttribute("label") || element.label || element.textContent || element.getAttribute("aria-label") || "");
// A closed banner or dialog keeps its parts, so height alone isn't enough
const shown = (element) => [element, ...(element.shadowRoot ? all("*", element.shadowRoot) : [])]
  .some((part) => part.getBoundingClientRect().height > 0 && getComputedStyle(part).visibility !== "hidden");
const named = (selector, wanted) => all(selector).find((element) => name(element) === wanted && shown(element));
const says = (node) => [node.getAttribute?.("title"), node.getAttribute?.("aria-description")].includes(${JSON.stringify(readOnly)});
// Marked on the control, on what holds it, or on the part that takes focus
const off = (element) => {
  for (let node = element; node; node = up(node)) {
    if (says(node)) return true;
  }
  return element.shadowRoot ? all("button, input, select, textarea", element.shadowRoot).some(says) : false;
};
const heading = () => all("gw-page-header")[0]?.getAttribute("heading") ?? "";
const press = (element) => (element.shadowRoot?.querySelector("button") ?? element).click();
`;

/** Every control on show, but not the parts a control is made of. */
const controls = `(() => {
  const kinds = "a[role=button], button, gw-action-button, gw-button, gw-checkbox, gw-input, gw-range, gw-segmented, gw-select, gw-switch, gw-textarea, input, sb-trackpad, select, textarea";
  const part = (element) => {
    for (let node = up(element); node; node = up(node)) {
      if (node.matches?.(kinds + ", gw-menu-button")) return true;
    }
    return false;
  };
  return all(kinds)
    .filter((element) => !part(element) && shown(element))
    .map((element) => ({
      host: element.getRootNode().host?.localName ?? "",
      element: element.localName,
      name: name(element),
      off: off(element),
    }));
})()`;

const clickThrough = (size: (typeof sizes)[number], home: string) =>
  Effect.gen(function* () {
    const problems: string[] = [];
    let where = "start";

    const report = (problem: string) => {
      problems.push(`${size.width} ${where}: ${problem}`);
    };

    const view = yield* Effect.acquireRelease(
      Effect.sync(
        () =>
          new Bun.WebView({
            backend: {
              type: "chrome",
              // A CI runner has no sandbox to give Chrome
              argv: process.env.CI === undefined ? [] : ["--no-sandbox"],
            },
            ...size,
            console: (type, ...args) => {
              if (type === "error") report(`console: ${args.join(" ")}`);
            },
          }),
      ),
      (opened) => Effect.sync(() => opened.close()),
    );

    const cdp = (method: string, params?: Parameters<Bun.WebView["cdp"]>[1]) =>
      Effect.promise(() => view.cdp(method, params));

    const evaluate = (script: string) =>
      Effect.promise(() =>
        view.evaluate(`(() => { ${helpers} return ${script}; })()`),
      );

    const until = (what: string, script: string) =>
      evaluate(script).pipe(
        Effect.repeat({
          until: (found) => Boolean(found),
          schedule: Schedule.spaced("50 millis"),
        }),
        Effect.timeoutOrElse({
          duration: "8 seconds",
          orElse: () =>
            Effect.fail(
              new ClickThroughError({
                message: [
                  `${size.width} ${where}: never happened: ${what}`,
                  ...problems,
                ].join("\n"),
              }),
            ),
        }),
      );

    const press = (what: string, element: string) =>
      until(what, element).pipe(Effect.andThen(evaluate(`press(${element})`)));

    // The page showing, by its address and its heading
    let at = "";
    let previous = "";

    /** Goes to a page by its `#` address and waits for it to draw. */
    const go = (page: string) =>
      Effect.gen(function* () {
        where = `/${page}`;

        if (page === at) return;

        yield* evaluate(`(location.hash = ${JSON.stringify(`#/${page}`)})`);
        yield* until(
          "the page",
          `heading() !== ${JSON.stringify(previous)} && heading()`,
        );
        // Controls are turned off once they've drawn their parts
        yield* Effect.sleep("150 millis");
        at = page;
        previous = String(yield* evaluate("heading()"));
      });

    // The page is on about:blank until it has somewhere to be
    yield* Effect.promise(() => view.navigate("about:blank"));

    for (const domain of ["Network", "Runtime", "Log", "Page"]) {
      yield* cdp(`${domain}.enable`);
    }

    view.addEventListener("Network.requestWillBeSent", (event) => {
      const { url } = Schema.decodeUnknownSync(RequestSent)(event).data.request;

      if (!url.startsWith("data:") && !url.startsWith(home)) {
        report(`left the demo: ${url}`);
      }
    });
    view.addEventListener("Runtime.exceptionThrown", (event) => {
      const { data } = Schema.decodeUnknownSync(Thrown)(event);

      report(`page error: ${JSON.stringify(data)}`);
    });
    view.addEventListener("Log.entryAdded", (event) => {
      const { entry } = Schema.decodeUnknownSync(LogEntry)(event).data;

      if (entry.level === "error") report(`log: ${entry.text}`);
    });

    const open = Effect.gen(function* () {
      yield* Effect.promise(() => view.navigate(home));
      yield* until("the overview", `all("gw-gauge").length`);
      at = "";
      previous = "Overview";
    });

    yield* open;

    const gauges = `JSON.stringify(all("gw-gauge").map((gauge) => gauge.value))`;
    const first = String(yield* evaluate(gauges));
    yield* until("a figure changing", `${gauges} !== ${JSON.stringify(first)}`);

    // The overview is showing, so it goes last
    for (const page of [...pages.slice(1), ""]) {
      yield* go(page);

      if (yield* evaluate(`all("page-not-found").length`)) {
        report("not found");
      }

      const found = Schema.decodeUnknownSync(Controls)(
        yield* evaluate(controls),
      );

      for (const control of found) {
        const allowed = working.some(
          ([host, name]) => host === control.host && name.test(control.name),
        );

        if (!control.off && !allowed) {
          report(
            `on and shouldn't be: ${control.element} "${control.name}" in ${control.host}`,
          );
        }
      }
    }

    for (const menu of menus) {
      yield* go(menu.page);
      where = `/${menu.page} ${menu.button}`;

      yield* press("a menu button", menu.button);

      const items = `all("[role^=menuitem]").filter(shown)`;
      yield* until("the menu", `${items}.length`);

      for (const item of Schema.decodeUnknownSync(MenuItems)(
        yield* evaluate(
          `${items}.map((item) => ({ name: squash(text(item)), off: item.disabled === true || item.getAttribute("aria-disabled") === "true" }))`,
        ),
      )) {
        if (!item.off && !menu.on?.test(item.name)) {
          report(`on and shouldn't be: menu item "${item.name}"`);
        }
      }

      if (menu.stays !== undefined) {
        const before = String(yield* evaluate(menu.stays));
        yield* until(
          "the table changing",
          `${menu.stays} !== ${JSON.stringify(before)}`,
        );
        // Long enough for a menu that's closing to have gone
        yield* Effect.sleep("300 millis");

        if (!(yield* evaluate(`${items}.length`))) {
          report("a change in the table closed the menu");
        }
      }

      for (const type of ["rawKeyDown", "keyUp"]) {
        yield* cdp("Input.dispatchKeyEvent", {
          type,
          key: "Escape",
          windowsVirtualKeyCode: 27,
        });
      }

      yield* until("the menu closing", `!${items}.length`);
    }

    // Pressing one that's off does nothing but say why
    yield* go("media");

    const track = `text(all("page-media")[0]).match(/Shenandoah|Greensleeves|Scarborough Fair/g)?.join()`;
    const playing = yield* evaluate(track);

    yield* press("Next", `named("gw-button", "Next")`);
    yield* until(
      "the reason",
      `squash(text(document.querySelector("gw-toaster"))).includes(${JSON.stringify(readOnly)})`,
    );

    if ((yield* evaluate(track)) !== playing) report("Next did something");

    // One that works does, and it's back to its start after a reload
    yield* go("audio");

    const mute = `named("gw-button", "Mute Desk Speakers")`;
    const muted = `${mute}?.pressed`;

    if ((yield* evaluate(muted)) !== false) report("started muted");

    yield* press("Mute", mute);
    yield* until("muting", `${muted} === true`);
    yield* Effect.promise(() => view.reload());
    yield* until("the page again", mute);

    if ((yield* evaluate(muted)) !== false) {
      report("muting outlived a reload");
    }

    // Refresh shows the same page, sorted the same way
    const address = "#/processes?sort=memory&order=asc";
    yield* go(address.slice(2));
    yield* Effect.promise(() => view.reload());
    yield* until("the processes again", `heading() === "Processes"`);

    if ((yield* evaluate("location.hash")) !== address) {
      report("refresh lost the address");
    }

    // Unsaved changes are asked about before they're dropped
    yield* go("settings");
    where = "/settings unsaved changes";

    const save = `named("gw-button", "Save")`;
    const autostart = `named("gw-switch", "Start automatically")?.querySelector("input")`;
    const dialog = `all("gw-dialog").find((dialog) => dialog.heading === "Unsaved changes" && dialog.open)`;

    const answer = (label: string) =>
      `[...((${dialog})?.querySelectorAll("gw-button") ?? [])].find((button) => squash(button.textContent) === ${JSON.stringify(label)})`;

    // One of the cards under "More settings"
    const link = `all("a").find((link) => link.getAttribute("href")?.endsWith("#media-directories") && shown(link))`;

    const onSettings = `(location.hash === "#/settings" && all("page-settings").length > 0)`;

    // Gone, not just closed: until then it's still the question being asked
    const answered = (label: string) =>
      press(label, answer(label)).pipe(
        Effect.andThen(
          until(
            "the dialog going",
            `all("gw-dialog").every((found) => found.heading !== "Unsaved changes")`,
          ),
        ),
      );

    yield* until("Save off while clean", `${save}?.disabled === true`);
    const saved = yield* evaluate(`${autostart}.checked`);
    const edited = `${onSettings} && ${autostart}?.checked === ${String(!saved)}`;

    const toggle = evaluate(`${autostart}.click()`).pipe(
      Effect.andThen(
        until("Save on once edited", `${save}.disabled === false`),
      ),
    );

    yield* toggle;

    // Staying on the same page never asks
    yield* evaluate(`(location.hash = "#/settings?same-page")`);
    yield* Effect.sleep("150 millis");

    if (yield* evaluate(`Boolean(${dialog})`)) report("asked on the same page");

    yield* evaluate("history.back()");
    yield* until("the edit kept", edited);

    yield* press("a link", link);
    yield* until("asking on a link", dialog);

    for (const type of ["rawKeyDown", "keyUp"]) {
      yield* cdp("Input.dispatchKeyEvent", {
        type,
        key: "Escape",
        windowsVirtualKeyCode: 27,
      });
    }

    yield* until(
      "Escape keeping the page",
      `all("gw-dialog").every((found) => found.heading !== "Unsaved changes") && ${edited}`,
    );

    yield* evaluate("history.back()");
    yield* until("asking on Back", `${dialog} && ${onSettings}`);
    yield* answered("Keep editing");
    yield* until("Back keeping the page", edited);

    yield* evaluate("history.back()");
    yield* until("asking on Back again", dialog);
    yield* answered("Leave");
    yield* until("Back leaving", `heading() === "Processes"`);

    at = "";
    previous = "Processes";
    yield* go("settings");
    where = "/settings unsaved changes";
    yield* until(
      "the saved value back",
      `${autostart}?.checked === ${String(saved)} && ${save}.disabled === true`,
    );

    yield* toggle;
    yield* press("Save", save);
    yield* until(
      "saving",
      `${save}.disabled === true && !${save}.loading && ${edited}`,
    );
    yield* press("a link", link);
    yield* until("leaving once saved", `!${onSettings}`);

    if (yield* evaluate(`Boolean(${dialog})`)) report("asked once saved");

    // The JSON view drops the dashboard's forms, so it asks too
    at = "";
    previous = String(yield* evaluate("heading()"));
    yield* evaluate(`(location.hash = "#/media")`);
    where = "/media unsaved changes";

    const field = `named("gw-input", "Name")?.querySelector("input")`;
    const view_ = `named("gw-segmented", "View")`;
    const json = `all("input", ${view_}.shadowRoot ?? ${view_}).find((input) => input.value === "json")`;

    yield* until("the directory form", field);
    // The demo refuses typing here, so the section is handed the text itself
    yield* evaluate(`(all("page-settings-media")[0].name = "Music")`);
    yield* until("the name typed", `${field}.value === "Music"`);
    yield* press("JSON", json);
    yield* until("asking for JSON", dialog);
    yield* answered("Keep editing");
    yield* until(
      "the dashboard staying",
      `${view_}.value === "dashboard" && location.hash === "#/media" && ${field}.value === "Music"`,
    );
    yield* press("JSON", json);
    yield* until("asking for JSON again", dialog);
    yield* answered("Leave");
    yield* until("the JSON view", `location.hash === "#/media?view=json"`);
    at = "media?view=json";
    previous = "Media";

    // With storage blocked, where even reading it throws
    where = "storage blocked";

    yield* cdp("Page.addScriptToEvaluateOnNewDocument", {
      source: `for (const store of ["localStorage", "sessionStorage"]) Object.defineProperty(window, store, { get() { throw new DOMException("blocked", "SecurityError"); } });`,
    });
    yield* open;
    yield* go("audio");

    return problems;
  });

const program = Effect.gen(function* () {
  const running = yield* server;
  const home = new URL(base, running.url).href;

  const problems = yield* Effect.forEach(
    sizes,
    (size) => Effect.scoped(clickThrough(size, home)),
    { concurrency: "unbounded" },
  );

  if (problems.flat().length > 0) {
    return yield* new ClickThroughError({
      message: [...new Set(problems.flat())].join("\n"),
    });
  }

  yield* Console.log("Clicked through the demo");
});

program.pipe(
  Effect.scoped,
  Effect.provide(BunServices.layer),
  BunRuntime.runMain,
);
