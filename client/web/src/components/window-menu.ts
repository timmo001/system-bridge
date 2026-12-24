import {
  mdiClose,
  mdiCursorDefaultClickOutline,
  mdiSkullOutline,
} from "@mdi/js";
import type {
  DesktopCompositor,
  DesktopWindow,
  DesktopWorkspace,
  HyprlandWindow,
} from "@timmo001/effect-system-bridge";
import { Match } from "effect";

import type { MenuItem } from "@timmo001/groundwork-ui/gw-menu-button.ts";
import { runRowAction, WindowAction, windowAction } from "~/lib/atoms";
import { rowMenuChoice } from "~/lib/select";
import { offItems } from "~/lib/off";

/** The window states each desktop can set. */
const settableStates = new Map<DesktopCompositor, readonly string[]>([
  ["hyprland", ["fullscreen", "maximised"]],
  ["wayland", ["fullscreen", "maximised", "minimised"]],
  ["windows", ["maximised", "minimised"]],
]);

const stateLabels = new Map([
  ["fullscreen", "Fullscreen"],
  ["maximised", "Maximised"],
  ["minimised", "Minimised"],
]);

export interface WindowMenuRow {
  readonly id: string;
  readonly window: DesktopWindow;
  /** What only Hyprland reports about the window. */
  readonly extra: HyprlandWindow | undefined;
  readonly compositor: DesktopCompositor;
  /** Where the window can be moved to, on Hyprland. */
  readonly workspaces: readonly DesktopWorkspace[];
}

const items = ({
  window,
  extra,
  compositor,
  workspaces,
}: WindowMenuRow): MenuItem[] => {
  const actions: MenuItem[] = [
    {
      value: "focus",
      label: "Focus",
      icon: mdiCursorDefaultClickOutline,
      disabled: window.focused,
    },
    { value: "close", label: "Close", icon: mdiClose },
  ];

  const states = (settableStates.get(compositor) ?? []).map(
    (state): MenuItem => ({
      value: state,
      label: stateLabels.get(state) ?? state,
      checkbox: true,
      checked: Match.value(state).pipe(
        Match.when("fullscreen", () => window.fullscreen === true),
        Match.when(
          "maximised",
          () =>
            window.maximised === true || extra?.fullscreen_mode === "maximised",
        ),
        Match.orElse(() => window.minimised === true),
      ),
    }),
  );

  if (compositor !== "hyprland") return [...actions, ...states];

  actions.push({
    value: "kill",
    label: "Kill",
    description: "Ends its app without asking",
    icon: mdiSkullOutline,
  });

  const settings: MenuItem[] = [
    {
      value: "floating",
      label: "Floating",
      checkbox: true,
      checked: window.floating === true,
    },
    {
      value: "pinned",
      label: "Pinned",
      description: "Shown on every workspace",
      checkbox: true,
      checked: extra?.pinned === true,
      disabled: window.floating !== true,
    },
  ];

  const moves = workspaces.flatMap((workspace): MenuItem[] =>
    workspace.id === window.workspace
      ? []
      : [
          {
            value: `workspace:${workspace.id}`,
            label: workspace.name ?? workspace.id,
            group: "Move to",
          },
        ],
  );

  return [...actions, ...states, ...settings, ...moves];
};

/**
 * A row's menu of its window's actions: focus or close it, change its state
 * and, on Hyprland, kill, float, pin or move it.
 */
export const windowMenu = (row: WindowMenuRow) => offItems(items(row));

const chosenAction = (item: string) => {
  switch (item) {
    case "close":
      return WindowAction.close();
    case "focus":
      return WindowAction.focus();
    case "kill":
      return WindowAction.kill();
    default:
      return WindowAction.move({
        workspace: item.replace(/^workspace:/, ""),
      });
  }
};

const toggledAction = (item: string, checked: boolean) => {
  switch (item) {
    case "floating":
    case "pinned":
      return WindowAction.set({ settings: { [item]: checked } });
    case "fullscreen":
    case "maximised":
    case "minimised":
      return WindowAction.state({ state: { [item]: checked } });
    default:
      return undefined;
  }
};

const run = (
  rows: readonly WindowMenuRow[],
  id: string,
  action: WindowAction | undefined,
) => {
  const window = rows.find((row) => row.id === id)?.window;

  if (window && action) {
    runRowAction(
      "desktop",
      window.app ?? window.title ?? "Window",
      windowAction(window.id),
      action,
    );
  }
};

export const onWindowMenuSelect =
  (rows: readonly WindowMenuRow[]) => (event: Event) => {
    const { row, item } = rowMenuChoice(event);

    run(rows, row, chosenAction(item));
  };

export const onWindowMenuCheck =
  (rows: readonly WindowMenuRow[]) => (event: Event) => {
    const { row, item, checked } = rowMenuChoice(event);

    run(rows, row, toggledAction(item, checked));
  };
