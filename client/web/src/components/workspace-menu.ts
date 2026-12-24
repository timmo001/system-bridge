import { mdiEyeOutline, mdiRenameOutline } from "@mdi/js";
import type {
  DesktopCompositor,
  DesktopWorkspace,
} from "@timmo001/effect-system-bridge";

import type { MenuItem } from "@timmo001/groundwork-ui/gw-menu-button.ts";
import { renamingWorkspace } from "./sb-workspace-rename";
import {
  focusWorkspace,
  registry,
  runRowAction,
  WorkspaceAction,
  workspaceAction,
} from "~/lib/atoms";
import { rowMenuChoice } from "~/lib/select";
import { offItems } from "~/lib/off";

export interface WorkspaceMenuRow {
  readonly id: string;
  readonly workspace: DesktopWorkspace;
  readonly compositor: DesktopCompositor;
  /** The displays it can be moved to, on Hyprland. */
  readonly displays: readonly string[];
}

const items = ({
  workspace,
  compositor,
  displays,
}: WorkspaceMenuRow): MenuItem[] => {
  // Windows can't switch workspaces for you
  const show: MenuItem[] =
    compositor === "windows"
      ? []
      : [
          {
            value: "show",
            label: "Show",
            icon: mdiEyeOutline,
            disabled: workspace.focused,
          },
        ];

  if (compositor !== "hyprland") return show;

  const moves = displays.flatMap((display): MenuItem[] =>
    display === workspace.display
      ? []
      : [{ value: `display:${display}`, label: display, group: "Move to" }],
  );

  return [
    ...show,
    { value: "rename", label: "Rename", icon: mdiRenameOutline },
    ...moves,
  ];
};

/**
 * A row's menu of its workspace's actions: show it and, on Hyprland, rename it
 * or move it to another display.
 */
export const workspaceMenu = (row: WorkspaceMenuRow) => offItems(items(row));

export const onWorkspaceMenu =
  (rows: readonly WorkspaceMenuRow[]) => (event: Event) => {
    const { row, item } = rowMenuChoice(event);

    const workspace = rows.find((each) => each.id === row)?.workspace;

    if (!workspace) return;

    const name = workspace.name ?? workspace.id;

    if (item === "show") {
      runRowAction("desktop", name, focusWorkspace(workspace.id), undefined);
    } else if (item === "rename") {
      registry.set(renamingWorkspace, { id: workspace.id, name });
    } else {
      runRowAction(
        "desktop",
        name,
        workspaceAction(workspace.id),
        WorkspaceAction.move({ display: item.replace(/^display:/, "") }),
      );
    }
  };
