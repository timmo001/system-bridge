import { afterAll, beforeAll, expect, test } from "bun:test";

// What DirtyState and the modules it builds its dialog with reach for:
// somewhere to listen and send events, and what they use as they load
const stubs = {
  window: new EventTarget(),
  CSSStyleSheet: class {
    readonly rules: string[] = [];

    replaceSync(text: string) {
      this.rules.push(text);
    }
  },
  HTMLElement: EventTarget,
};

const originals = Object.keys(stubs).map(
  (name) => [name, Object.getOwnPropertyDescriptor(globalThis, name)] as const,
);

beforeAll(() => {
  for (const [name, value] of Object.entries(stubs)) {
    Object.defineProperty(globalThis, name, { configurable: true, value });
  }
});

afterAll(() => {
  for (const [name, original] of originals) {
    if (original === undefined) Reflect.deleteProperty(globalThis, name);
    else Object.defineProperty(globalThis, name, original);
  }
});

/** Whether closing the tab now would ask first. */
const closingAsks = () => {
  const event = new Event("beforeunload", { cancelable: true });

  window.dispatchEvent(event);

  return event.defaultPrevented;
};

test("closing the tab asks only while there are unsaved changes", async () => {
  // Loaded once the stubs are in place
  const { DirtyState } = await import("@timmo001/groundwork-ui/dirty.ts");
  const dirty = new DirtyState<string>();

  dirty.start("");
  expect(closingAsks()).toBe(false);

  dirty.update("a");
  expect(closingAsks()).toBe(true);

  dirty.markClean();
  expect(closingAsks()).toBe(false);

  dirty.update("b");
  expect(closingAsks()).toBe(true);

  dirty.dispose();
  expect(closingAsks()).toBe(false);
});
