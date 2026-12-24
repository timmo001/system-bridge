/**
 * The made-up computer. Each file holds plain values, with times as offsets
 * from when the page opened, and this puts them together.
 */
import type {
  ClipboardText,
  CommandPrefab,
  DiscordSetup,
  DiskMountsResponse,
  HyprlandCursorPosition,
  HyprlandEvent,
  HyprlandLog,
  HyprlandOptionValue,
  InputStatus,
  NotificationEvent,
  Settings,
} from "@timmo001/effect-system-bridge";

import type { KeyedClient, PushSubscriber } from "~/lib/devices";
import type { Release } from "~/lib/releases";

import { audio } from "./audio";
import { battery } from "./battery";
import { bluetooth } from "./bluetooth";
import { cameras } from "./cameras";
import { cpu } from "./cpu";
import { desktop, hyprlandEvents, hyprlandReads } from "./desktop";
import { keyedClients, pushSubscribers } from "./devices";
import { discord, discordSetup } from "./discord";
import { diskMounts, disks } from "./disks";
import { displays } from "./displays";
import { gpus } from "./gpus";
import { history } from "./history";
import { clipboard, inputStatus } from "./input";
import { media } from "./media";
import { memory } from "./memory";
import { networks } from "./networks";
import { notifications } from "./notifications";
import { Offset, type Plain } from "./offsets";
import { processes } from "./processes";
import { releases } from "./releases";
import { sensors } from "./sensors";
import { services } from "./services";
import { commandPrefabs, settings } from "./settings";
import { system } from "./system";
import type { Modules } from "./types";

interface Computer {
  readonly modules: Modules;
  readonly settings: Settings;
  readonly commandPrefabs: readonly CommandPrefab[];
  readonly diskMounts: DiskMountsResponse;
  readonly discordSetup: DiscordSetup;
  readonly inputStatus: InputStatus;
  readonly clipboard: ClipboardText;
  readonly hyprlandReads: {
    readonly option: HyprlandOptionValue;
    readonly cursor: HyprlandCursorPosition;
    readonly log: HyprlandLog;
  };
  readonly hyprlandEvents: readonly HyprlandEvent[];
  readonly notifications: readonly NotificationEvent[];
  readonly history: { readonly span: number; readonly every: number };
  readonly releases: readonly Release[];
  readonly keyedClients: readonly KeyedClient[];
  readonly pushSubscribers: readonly PushSubscriber[];
}

const computer = {
  modules: {
    audio,
    battery,
    bluetooth,
    cameras,
    cpu,
    desktop,
    discord,
    disks,
    displays,
    gpus,
    media,
    memory,
    networks,
    processes,
    sensors,
    services,
    system,
  },
  settings,
  commandPrefabs,
  diskMounts,
  discordSetup,
  inputStatus,
  clipboard,
  hyprlandReads,
  hyprlandEvents,
  notifications,
  history,
  releases,
  keyedClients,
  pushSubscribers,
} satisfies Plain<Computer>;

export type DemoData = Computer;

/**
 * The made-up computer as it is at `openedAt`, a fresh copy each time: the
 * round trip through JSON swaps each `Offset` for its time.
 */
/* oxlint-disable typescript/no-unsafe-return -- JSON has no types to keep */
export const demoData = (openedAt: number): DemoData =>
  JSON.parse(
    JSON.stringify(computer, (_, value) =>
      value instanceof Offset ? value.at(openedAt) : value,
    ),
  );
/* oxlint-enable typescript/no-unsafe-return */

export type { Modules };
