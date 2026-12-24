import "@timmo001/groundwork-ui/define/gw-range.ts";
import { GwRange } from "@timmo001/groundwork-ui/gw-range.ts";
import "@timmo001/groundwork-ui/define/gw-segmented.ts";
import { GwSegmented } from "@timmo001/groundwork-ui/gw-segmented.ts";
import "@timmo001/groundwork-ui/define/gw-select.ts";
import { GwSelect } from "@timmo001/groundwork-ui/gw-select.ts";
import { Option, Schema } from "effect";

/** The value a `gw-select` or `gw-segmented` changed to, from its `change` event. */
export const selectValue = (event: Event): string =>
  event.currentTarget instanceof GwSelect ||
  event.currentTarget instanceof GwSegmented
    ? event.currentTarget.value
    : "";

/** The `gw-range` a `change` event came from, once it's let go. */
export const rangeTarget = (event: Event): GwRange | null =>
  event.currentTarget instanceof GwRange ? event.currentTarget : null;

const MenuSelectDetail = Schema.Struct({ value: Schema.String });

const MenuCheckDetail = Schema.Struct({
  value: Schema.String,
  checked: Schema.Boolean,
});

const RowMenuDetail = Schema.Struct({
  value: Schema.String,
  item: Schema.String,
  checked: Schema.optionalKey(Schema.Boolean),
});

const decodeSelect = Schema.decodeUnknownOption(MenuSelectDetail);

const decodeCheck = Schema.decodeUnknownOption(MenuCheckDetail);

const decodeRowMenu = Schema.decodeUnknownOption(RowMenuDetail);

/**
 * What was chosen in a `gw-table` row's menu, from its `menu-select` or
 * `menu-check` event: the row's key and the item.
 */
export const rowMenuChoice = (event: Event) =>
  decodeRowMenu(event instanceof CustomEvent ? event.detail : undefined).pipe(
    Option.match({
      onNone: () => ({ row: "", item: "", checked: false }),
      onSome: ({ value, item, checked }) => ({
        row: value,
        item,
        checked: checked ?? false,
      }),
    }),
  );

/** The value of the item chosen in a `gw-menu-button`, from its `select` event. */
export const menuValue = (event: Event): string =>
  decodeSelect(event instanceof CustomEvent ? event.detail : undefined).pipe(
    Option.match({ onNone: () => "", onSome: ({ value }) => value }),
  );

/** The checkbox item toggled in a `gw-menu-button`, from its `check` event. */
export const menuCheck = (event: Event): typeof MenuCheckDetail.Type =>
  Option.getOrElse(
    decodeCheck(event instanceof CustomEvent ? event.detail : undefined),
    () => ({ value: "", checked: false }),
  );
