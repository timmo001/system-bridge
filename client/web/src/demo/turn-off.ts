import { toast } from "@timmo001/groundwork-ui/gw-toast.ts";

import type * as Env from "../lib/env";
import { readOnly } from "./words";

/** The controls a turned-off form holds. */
const controls =
  "gw-action-button, gw-button, gw-checkbox, gw-input, gw-range, gw-segmented, gw-select, gw-switch, gw-textarea, button, input, select, textarea";

/** What in a control takes the focus, and so what a screen reader reads. */
const focusable =
  "a[href], button, input, select, textarea, [tabindex], [role=application]";

/** Keys that change a slider, a set of options or a picker on their own. */
const stepping = new Set([
  "ArrowDown",
  "ArrowLeft",
  "ArrowRight",
  "ArrowUp",
  "End",
  "Home",
  "PageDown",
  "PageUp",
]);

const refuse = (event: Event) => {
  event.preventDefault();
  event.stopImmediatePropagation();
  // The banner may have scrolled away, so say why where they are
  toast(readOnly, { key: "read-only" });
};

const typedInto = (
  target: EventTarget | undefined,
): target is HTMLInputElement | HTMLTextAreaElement =>
  target instanceof HTMLTextAreaElement ||
  (target instanceof HTMLInputElement &&
    !["checkbox", "radio", "range"].includes(target.type));

const onKey = (event: Event) => {
  if (!(event instanceof KeyboardEvent)) return;

  if (event.ctrlKey || event.metaKey || event.altKey) return;

  const target = event.composedPath()[0];
  const { key } = event;

  const steps =
    stepping.has(key) &&
    ((target instanceof HTMLInputElement &&
      (target.type === "radio" || target.type === "range")) ||
      (event.currentTarget instanceof Element &&
        event.currentTarget.localName === "gw-select"));

  const types =
    typedInto(target) &&
    (key.length === 1 || key === "Backspace" || key === "Delete");

  // The trackpad's buttons press on the key itself, not on the click
  const presses =
    (key === "Enter" || key === " ") &&
    event.currentTarget instanceof Element &&
    event.currentTarget.localName === "sb-trackpad";

  // A button clicks on these; a chosen option does nothing with them
  const picks =
    key === " " &&
    target instanceof HTMLInputElement &&
    target.type === "radio";

  // Elsewhere Enter and Space press a button with a click, refused there
  if (
    presses ||
    picks ||
    steps ||
    types ||
    (key === "Enter" && target instanceof HTMLInputElement)
  ) {
    refuse(event);
  }
};

/** Stops a drag before it starts, on a slider or the trackpad. */
const onPress = (event: Event) => {
  const target = event.composedPath()[0];

  if (
    (target instanceof HTMLInputElement && target.type === "range") ||
    (event.currentTarget instanceof Element &&
      event.currentTarget.localName === "sb-trackpad")
  ) {
    refuse(event);
  }
};

/** What a slider read before anything moved it, to put back. */
const values = new WeakMap<HTMLInputElement, string>();

const onFocus = (event: Event) => {
  const target = event.composedPath()[0];

  if (target instanceof HTMLInputElement) values.set(target, target.value);
};

// A screen reader can move a slider with no key or pointer
const onValue = (event: Event) => {
  const target = event.composedPath()[0];

  if (target instanceof HTMLInputElement && target.type === "range") {
    target.value = values.get(target) ?? target.defaultValue;
  }

  refuse(event);
};

const listeners = [
  ["click", refuse],
  ["keydown", onKey],
  ["pointerdown", onPress],
  ["mousedown", onPress],
  ["touchstart", onPress],
  ["pointermove", onPress],
  ["pointerup", onPress],
  ["wheel", onPress],
  ["focusin", onFocus],
  ["input", onValue],
  ["change", onValue],
] as const;

/** Says on `part` that it's off and why, leaving it able to take the focus. */
const mark = (part: Element) => {
  part.removeAttribute("disabled");
  part.setAttribute("aria-disabled", "true");
  part.setAttribute("aria-description", readOnly);

  if (typedInto(part)) part.readOnly = true;

  if (part instanceof HTMLElement) part.style.cursor = "default";
};

/** `root`, and every shadow root inside it, however deep. */
const roots = (root: Element | ShadowRoot): (Element | ShadowRoot)[] => [
  root,
  ...(root instanceof Element && root.shadowRoot ? roots(root.shadowRoot) : []),
  ...[...root.querySelectorAll("*")].flatMap((part) =>
    part.shadowRoot ? roots(part.shadowRoot) : [],
  ),
];

const turnedOff = new WeakSet<Element>();

/**
 * Keeps a control, or every control in a form, where it can be reached, and
 * gives the reason in place of what it does.
 */
export const turnOff = ((element: Element) => {
  if (turnedOff.has(element)) return;

  turnedOff.add(element);

  const form = element instanceof HTMLFormElement;

  const apply = () => {
    if (form) {
      for (const control of element.querySelectorAll(controls)) {
        // A control's own parts are marked with it
        if (control.parentElement?.closest(controls) == null) turnOff(control);
      }

      return;
    }

    element.removeAttribute("disabled");

    if (element.matches(focusable)) mark(element);

    for (const root of roots(element)) {
      if (root instanceof ShadowRoot) observe(root);

      for (const part of root.querySelectorAll(focusable)) mark(part);
    }
  };

  // A control draws itself again as its values change
  const watch = new MutationObserver(apply);

  const observe = (root: Node) =>
    watch.observe(root, {
      attributeFilter: ["disabled"],
      childList: true,
      subtree: true,
    });

  observe(element);

  if (form) {
    element.addEventListener("submit", refuse, { capture: true });
  } else {
    element.setAttribute("title", readOnly);

    if (element instanceof HTMLElement) element.style.opacity = "0.5";

    for (const [type, listener] of listeners) {
      element.addEventListener(type, listener, {
        capture: true,
        passive: false,
      });
    }
  }

  apply();

  // A custom element draws its parts after it's first put on the page
  if ("updateComplete" in element) {
    void Promise.resolve(element.updateComplete).then(apply);
  }
}) satisfies typeof Env.turnOff;
