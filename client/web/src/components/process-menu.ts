import { mdiClose, mdiSkullOutline } from "@mdi/js";
import type { Process } from "@timmo001/effect-system-bridge";

import type { MenuItem } from "@timmo001/groundwork-ui/gw-menu-button.ts";
import { killProcess, runRowAction } from "~/lib/atoms";
import { rowMenuChoice } from "~/lib/select";
import { offItems } from "~/lib/off";

const items: readonly MenuItem[] = [
  {
    value: "end",
    label: "End",
    description: "Asks it to stop, so it can save first",
    icon: mdiClose,
  },
  {
    value: "force",
    label: "Force end",
    description: "Ends it straight away, losing anything unsaved",
    icon: mdiSkullOutline,
  },
];

/** A row's menu to end its process, asking it to stop or forcing it. */
export const processMenu = () => offItems(items);

export const onProcessMenu =
  (processes: readonly Process[]) => (event: Event) => {
    const { row, item } = rowMenuChoice(event);

    const process = processes.find((each) => String(each.id) === row);

    if (process) {
      runRowAction(
        "processes",
        process.name ?? row,
        killProcess(process.id),
        item === "force",
      );
    }
  };
