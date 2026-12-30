import "@timmo001/groundwork-ui/define/gw-table.ts";
import { GwTable } from "@timmo001/groundwork-ui/gw-table.ts";
import { render, type TemplateResult } from "lit";

/**
 * What a column's cell shows, from a Lit template. `gw-table` asks again with
 * each update and passes what the row's cell returned last time as `shown`.
 * Rendering into that same element keeps what's in it, such as a button with
 * the focus. A row scrolled back into view has none, and starts anew.
 */
export const cell = (
  content: TemplateResult | string,
  shown: Node | string | undefined,
): HTMLElement => {
  const element =
    shown instanceof HTMLElement ? shown : document.createElement("span");

  element.className = "contents";
  render(content, element);

  return element;
};

/**
 * The few layout and text classes cells use from the shared styles, which
 * don't reach into `gw-table`'s shadow root otherwise.
 */
const cellStyles = new CSSStyleSheet();

cellStyles.replaceSync(`
  /* Holds a cell's template without a box, so it's laid out as if it weren't
     there */
  .contents {
    display: contents;
  }

  .muted {
    color: var(--gw-color-text-secondary);
  }

  .xsmall {
    font-size: var(--gw-font-size-xs);
  }

  .mono {
    font-family: var(--gw-font-mono);
  }

  .row {
    display: flex;
    align-items: center;
    gap: var(--gw-space-2);
  }

  .wrap {
    flex-wrap: wrap;
  }

  a {
    color: var(--gw-color-accent);
  }

  /* Keeps the button's hidden status text inside the table's scroller, so it
     can't widen the page */
  gw-action-button {
    position: relative;
  }
`);

/**
 * Groundwork's `gw-table`, with the shared cell classes, so columns can draw
 * their cells as the rest of the app does.
 */
export class SbTable extends GwTable {
  static override styles = [...GwTable.styles, cellStyles];
}

SbTable.define("sb-table");

declare global {
  interface HTMLElementTagNameMap {
    "sb-table": SbTable;
  }
}
