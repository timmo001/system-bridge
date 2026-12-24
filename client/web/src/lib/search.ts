/**
 * The command menu's index: every page, then what the pages show (the
 * computer, displays, media players, audio and Bluetooth devices, disks,
 * sensors, networks, GPUs, processes and services), plus a few safe actions,
 * each weighted by its kind, the page you're on and whether it needs you.
 * Groundwork's ranking does the rest, as
 * https://groundwork.timmo.dev/components/overlays/#ranking sets out, with a
 * chip for each kind to narrow it. Pure, so it builds without a page; the
 * app feeds it the atoms and the router's links.
 */
import type {
  MediaAction,
  ModuleName,
  ModulesData,
} from "@timmo001/effect-system-bridge";
import type { CommandChip } from "@timmo001/groundwork-ui/gw-command-menu.ts";
import type { OptionItem } from "@timmo001/groundwork-ui/gw-option-list.ts";
import {
  mdiAlertCircleOutline,
  mdiApplicationCogOutline,
  mdiBluetooth,
  mdiExpansionCardVariant,
  mdiHarddisk,
  mdiLan,
  mdiLightningBolt,
  mdiListStatus,
  mdiMonitor,
  mdiPalette,
  mdiPause,
  mdiPlay,
  mdiPlayCircleOutline,
  mdiServerNetwork,
  mdiSkipNext,
  mdiSkipPrevious,
  mdiThermometer,
  mdiViewDashboardOutline,
  mdiVolumeHigh,
} from "@mdi/js";

import { hashRouting, readOnly } from "./env";
import { parse } from "./router";

/** A page of the app, as the navigation lists it. */
export interface SearchPage {
  readonly id: string;
  readonly label: string;
  readonly icon: string;
  readonly href: string;
  /** The navigation's section, such as Settings, or empty for the pages. */
  readonly section: string;
}

/** What the index is built from: the atoms' values, as far as each has loaded. */
export interface SearchData {
  readonly pages: readonly SearchPage[];
  readonly modules: ModulesData;
  /** The connected computer's address, such as `desktop:9170`. */
  readonly address: string | undefined;
  /** Whether it runs in the Android app, which keeps its own computers page. */
  readonly inApp: boolean;
  /** The themes the picker offers, for the theme actions. */
  readonly themes: readonly { readonly id: string; readonly label: string }[];
}

/** The router's links, passed in so the index needs no page. */
export interface SearchLinks {
  /** A module's page, its table searched for `q` when given. */
  readonly module: (module: ModuleName, q?: string) => string;
}

/** The kinds of thing it finds, each a group, in the order they show. */
type Kind =
  | "pages"
  | "needsYou"
  | "computers"
  | "media"
  | "displays"
  | "audio"
  | "bluetooth"
  | "disks"
  | "sensors"
  | "networks"
  | "gpus"
  | "processes"
  | "services"
  | "actions";

const groups: Record<Kind, string> = {
  pages: "Pages",
  needsYou: "Needs you",
  computers: "Computers",
  media: "Media players",
  displays: "Displays",
  audio: "Audio devices",
  bluetooth: "Bluetooth devices",
  disks: "Disks",
  sensors: "Sensors",
  networks: "Networks",
  gpus: "GPUs",
  processes: "Processes",
  services: "Services",
  actions: "Actions",
};

const groupOrder: readonly Kind[] = [
  "pages",
  "needsYou",
  "computers",
  "media",
  "displays",
  "audio",
  "bluetooth",
  "disks",
  "sensors",
  "networks",
  "gpus",
  "processes",
  "services",
  "actions",
];

/** The icon each kind's chip shows, the one its page or items use. */
const kindIcon: Record<Kind, string> = {
  pages: mdiViewDashboardOutline,
  needsYou: mdiAlertCircleOutline,
  computers: mdiServerNetwork,
  media: mdiPlayCircleOutline,
  displays: mdiMonitor,
  audio: mdiVolumeHigh,
  bluetooth: mdiBluetooth,
  disks: mdiHarddisk,
  sensors: mdiThermometer,
  networks: mdiLan,
  gpus: mdiExpansionCardVariant,
  processes: mdiApplicationCogOutline,
  services: mdiListStatus,
  actions: mdiLightningBolt,
};

/** The module whose page shows each kind, for weighting by the page you're on. */
const kindModule: Partial<Record<Kind, ModuleName>> = {
  computers: "system",
  needsYou: "system",
  media: "media",
  displays: "displays",
  audio: "audio",
  bluetooth: "bluetooth",
  disks: "disks",
  sensors: "sensors",
  networks: "networks",
  gpus: "gpus",
  processes: "processes",
  services: "services",
};

/**
 * The menu's chips, one for each kind in the order the groups show, so the
 * search can be narrowed to one kind. The menu leaves out those with nothing
 * in them.
 */
export const searchChips: readonly CommandChip[] = groupOrder.map((kind) => ({
  value: kind,
  label: groups[kind],
  icon: kindIcon[kind],
}));

/**
 * How much each kind counts: the pages, looked for most, highest, then what's
 * usually the goal on them, and the long lists that are rarely, lowest.
 */
const kindWeight: Record<Kind, number> = {
  pages: 1.3,
  needsYou: 1.2,
  computers: 1.1,
  media: 1.1,
  services: 1.1,
  displays: 1,
  audio: 1,
  bluetooth: 1,
  disks: 1,
  processes: 0.9,
  sensors: 0.9,
  networks: 0.9,
  gpus: 0.9,
  actions: 0.8,
};

/** What the page you're on is about. */
const aboutWeight = 1.6;

/** The page you're on, in Pages. */
const currentWeight = 1.3;

/** Something that needs you: a failed service, a full disk, an update. */
const needsYouWeight = 1.2;

/** What each page is for, in the words someone would search with. */
const pageAboutById = {
  overview: ["home, dashboard, summary of the computer, start page"],
  remote: [
    "control the computer from here, trackpad, mouse and keyboard",
    "type text, remote input",
  ],
  "module-audio": ["sound, volume, speakers, microphone, mute, output device"],
  "module-battery": ["charge, power left, laptop battery, time remaining"],
  "module-bluetooth": ["pair, connect headphones, wireless devices"],
  "module-cameras": ["webcam, camera in use, take a picture"],
  "module-cpu": ["processor usage, load, cores, frequency, how busy"],
  "module-desktop": [
    "windows, workspaces, keyboard layout, Hyprland, window manager",
  ],
  "module-discord": ["voice, mute, deafen, calls"],
  "module-disks": ["storage, free space, drives, partitions, mounts"],
  "module-displays": [
    "monitors, screens, resolution, refresh rate, brightness",
  ],
  "module-gpus": ["graphics card, video card load, VRAM, temperature"],
  "module-media": [
    "what's playing, music, video, play, pause, skip, media players",
  ],
  "module-memory": ["RAM, swap, memory usage"],
  "module-networks": ["network interfaces, wifi, IP address, traffic"],
  "module-processes": ["running programs, apps, task manager, kill, end task"],
  "module-sensors": ["temperatures, fans, how hot, cooling"],
  "module-services": [
    "services, timers, backups, syncs, health checks, what's busy or failed",
  ],
  "module-system": [
    "host name, platform, uptime, version, updates, reboot",
    "commands, notifications, open a link or file, power",
  ],
  settings: ["general settings, preferences, options, autostart"],
  settingsAppearance: ["theme, colours, light or dark mode, look"],
  settingsDevices: [
    "phones and apps paired with this computer, keys, notifications",
    "install the app",
  ],
  connection: ["host, port, token, address, connect to another computer"],
  whatsNew: ["changelog, release notes, latest version"],
} satisfies Readonly<Record<string, readonly string[]>>;

const pageAbout = new Map(Object.entries(pageAboutById));

/** An option as the index builds it, with its kind to order it by. */
interface Entry {
  readonly kind: Kind;
  readonly option: OptionItem;
}

const entry = (
  kind: Kind,
  option: Omit<OptionItem, "group" | "weight">,
  weight: number,
): Entry => ({ kind, option: { ...option, group: groups[kind], weight } });

/** Service health that needs someone to look. */
const unhealthy = new Set([
  "failed",
  "missing",
  "degraded",
  "warning",
  "stale",
]);

/** A disk at least this full needs you. */
const fullPercent = 90;

const playing = (status: string | null | undefined) =>
  status?.toLowerCase() === "playing";

/** Whether a sensor reads at or past its high mark. */
const hot = (temperature: number, high: number) =>
  high > 0 && temperature >= high;

/** How many things need the person, for the jump button's chip. */
export const needsYouCount = (modules: ModulesData): number => {
  const system = modules.system;

  return (
    (modules.services?.items.filter((item) => unhealthy.has(item.health))
      .length ?? 0) +
    (system?.version_newer_available === true ? 1 : 0) +
    (system?.pending_reboot === true ? 1 : 0)
  );
};

const modes = [
  { id: "auto", label: "Auto" },
  { id: "light", label: "Light" },
  { id: "dark", label: "Dark" },
  { id: "darker", label: "Darker" },
] as const;

/**
 * The menu's options for the page `current` (a navigation item's id): every
 * group in a fixed order, Pages first, with what the page is about first in
 * each group, as the list shows before anything is typed.
 */
export const searchOptions = (
  data: SearchData,
  links: SearchLinks,
  current: string | undefined,
): readonly OptionItem[] => {
  const { modules } = data;

  const weigh = (kind: Kind, needsYou = false) => {
    const module = kindModule[kind];

    return (
      kindWeight[kind] *
      (module !== undefined && current === `module-${module}`
        ? aboutWeight
        : 1) *
      (needsYou ? needsYouWeight : 1)
    );
  };

  const system = modules.system;

  const entries: Entry[] = [
    ...data.pages.map((page) =>
      entry(
        "pages",
        {
          value: `go:${page.href}`,
          label: page.label,
          icon: page.icon,
          ...(page.section !== "" && { description: page.section }),
          keywords: pageAbout.get(page.id) ?? [],
        },
        kindWeight.pages * (page.id === current ? currentWeight : 1),
      ),
    ),

    ...(system?.version_newer_available === true
      ? [
          entry(
            "needsYou",
            {
              value:
                system.version_latest_url === null
                  ? `go:${links.module("system")}`
                  : `ext:${system.version_latest_url}`,
              label: `Update System Bridge to ${system.version_latest ?? "the latest version"}`,
              icon: mdiAlertCircleOutline,
              description: `Running ${system.version}`,
              keywords: ["new version, upgrade, release available"],
            },
            weigh("needsYou", true),
          ),
        ]
      : []),

    ...(system?.pending_reboot === true
      ? [
          entry(
            "needsYou",
            {
              value: `go:${links.module("system")}`,
              label: "Restart to finish updating",
              icon: mdiAlertCircleOutline,
              description: system.hostname,
              keywords: ["pending reboot, restart needed"],
            },
            weigh("needsYou", true),
          ),
        ]
      : []),

    ...(system !== undefined && (system.package_updates ?? 0) > 0
      ? [
          entry(
            "needsYou",
            {
              value: `go:${links.module("system")}`,
              label: `${system.package_updates} package updates`,
              icon: mdiAlertCircleOutline,
              description: system.hostname,
              keywords: ["system updates, upgrade packages, outdated"],
            },
            weigh("needsYou", true),
          ),
        ]
      : []),

    ...(system === undefined
      ? []
      : [
          entry(
            "computers",
            {
              value: `go:${links.module("system")}`,
              label: system.hostname,
              icon: mdiServerNetwork,
              description: [
                data.address,
                `${system.platform} ${system.platform_version}`,
              ]
                .filter((part) => part !== undefined && part !== "")
                .join(" · "),
              keywords: [
                "the computer connected to, machine, host",
                system.fqdn,
                system.ip_address_4,
                system.ip_address_6,
              ],
            },
            weigh("computers"),
          ),
        ]),

    ...(modules.media?.players ?? []).map((player) =>
      entry(
        "media",
        {
          value: `go:${links.module("media")}`,
          label: player.name,
          icon: mdiPlayCircleOutline,
          description: [player.title, player.artist]
            .filter((part) => part !== "")
            .join(" · "),
          keywords: [
            "media player, what's playing, music, video",
            player.status.toLowerCase(),
            ...(player.album_title === null ? [] : [player.album_title]),
          ],
        },
        weigh("media"),
      ),
    ),

    ...(modules.displays ?? []).map((display) =>
      entry(
        "displays",
        {
          value: `go:${links.module("displays", display.name)}`,
          label: display.name,
          icon: mdiMonitor,
          description: [
            `${display.resolution_horizontal}×${display.resolution_vertical}`,
            ...(display.refresh_rate === null
              ? []
              : [`${Math.round(display.refresh_rate)} Hz`]),
            ...(display.is_primary === true ? ["primary"] : []),
          ].join(" · "),
          keywords: ["monitor, screen, resolution, brightness", display.id],
        },
        weigh("displays"),
      ),
    ),

    ...[
      ...(modules.audio?.outputs ?? []).map((device) => ({
        device,
        kind: "Output",
      })),
      ...(modules.audio?.inputs ?? []).map((device) => ({
        device,
        kind: "Input",
      })),
    ].map(({ device, kind }) =>
      entry(
        "audio",
        {
          value: `go:${links.module("audio")}`,
          label: device.name,
          icon: mdiVolumeHigh,
          description: [
            kind,
            ...(device.default ? ["default"] : []),
            ...(device.muted === true ? ["muted"] : []),
          ].join(" · "),
          keywords: [
            kind === "Output"
              ? "speakers, headphones, sound output, volume"
              : "microphone, sound input, mic",
          ],
        },
        weigh("audio"),
      ),
    ),

    ...(modules.bluetooth?.devices ?? []).map((device) =>
      entry(
        "bluetooth",
        {
          value: `go:${links.module("bluetooth")}`,
          label: device.name,
          icon: mdiBluetooth,
          description: device.connected ? "Connected" : "Not connected",
          keywords: [
            "paired wireless device, headphones, controller",
            device.address,
            ...(device.type === null ? [] : [device.type]),
          ],
        },
        weigh("bluetooth"),
      ),
    ),

    ...(modules.disks?.devices ?? []).flatMap((disk) =>
      disk.partitions
        .filter((partition) => partition.category === "primary")
        .map((partition) => {
          const percent = partition.usage?.percent;
          const full = percent !== undefined && percent >= fullPercent;

          return entry(
            "disks",
            {
              value: `go:${links.module("disks", partition.mount_point)}`,
              label: partition.mount_point,
              icon: mdiHarddisk,
              description: [
                partition.device,
                ...(percent === undefined
                  ? []
                  : [`${Math.round(percent)}% used`]),
              ].join(" · "),
              keywords: [
                "drive, partition, free space, storage",
                disk.name,
                partition.filesystem_type,
                ...(full ? ["almost full, out of space"] : []),
              ],
            },
            weigh("disks", full),
          );
        }),
    ),

    ...(modules.sensors?.temperatures ?? []).map((sensor) => {
      const tooHot = hot(sensor.temperature, sensor.high);

      return entry(
        "sensors",
        {
          value: `go:${links.module("sensors", sensor.key)}`,
          label: sensor.key,
          icon: mdiThermometer,
          description: `${Math.round(sensor.temperature)} °C`,
          keywords: [
            "temperature, how hot",
            ...(tooHot ? ["overheating, too hot"] : []),
          ],
        },
        weigh("sensors", tooHot),
      );
    }),

    ...(modules.networks?.networks ?? []).flatMap((network) =>
      network.name === null
        ? []
        : [
            entry(
              "networks",
              {
                value: `go:${links.module("networks", network.name)}`,
                label: network.name,
                icon: mdiLan,
                description: [
                  ...(network.wifi?.ssid == null ? [] : [network.wifi.ssid]),
                  ...network.addresses.flatMap((address) =>
                    address.family === "AF_INET" && address.address !== null
                      ? [address.address]
                      : [],
                  ),
                ].join(" · "),
                keywords: [
                  "network interface, adapter, wifi, ethernet, IP address",
                ],
              },
              weigh("networks"),
            ),
          ],
    ),

    ...(modules.gpus ?? []).map((gpu) =>
      entry(
        "gpus",
        {
          value: `go:${links.module("gpus")}`,
          label: gpu.name,
          icon: mdiExpansionCardVariant,
          ...(gpu.core_load !== null && {
            description: `${Math.round(gpu.core_load)}% load`,
          }),
          keywords: ["graphics card, video card"],
        },
        weigh("gpus"),
      ),
    ),

    ...processEntries(modules, links, weigh),

    ...(modules.services?.items ?? []).map((item) => {
      const needsYou = unhealthy.has(item.health);

      return entry(
        "services",
        {
          value: `go:${links.module("services", item.label)}`,
          label: item.label,
          icon: mdiListStatus,
          description: [
            item.health,
            ...(item.busy ? ["busy"] : []),
            ...(item.summary === null ? [] : [item.summary]),
          ].join(" · "),
          keywords: [
            `${item.kind}, service, timer, backup, sync, health check`,
            item.provider,
            item.id,
            ...(needsYou ? ["failed, broken, needs attention"] : []),
          ],
        },
        weigh("services", needsYou),
      );
    }),

    ...actions(data, weigh),
  ];

  const rank = new Map(groupOrder.map((kind, index) => [kind, index]));

  return entries
    .map((built, index) => ({ ...built, index }))
    .sort(
      (a, b) =>
        (rank.get(a.kind) ?? 0) - (rank.get(b.kind) ?? 0) ||
        (b.option.weight ?? 1) - (a.option.weight ?? 1) ||
        a.index - b.index,
    )
    .map(({ option }) => option);
};

/** One option for each program, however many processes it runs. */
const processEntries = (
  modules: ModulesData,
  links: SearchLinks,
  weigh: (kind: Kind) => number,
): readonly Entry[] => {
  const counts = new Map<string, number>();

  for (const process of modules.processes ?? []) {
    if (process.name !== null && process.name !== "") {
      counts.set(process.name, (counts.get(process.name) ?? 0) + 1);
    }
  }

  return [...counts].map(([name, count]) =>
    entry(
      "processes",
      {
        value: `go:${links.module("processes", name)}`,
        label: name,
        icon: mdiApplicationCogOutline,
        description: count === 1 ? "1 process" : `${count} processes`,
        keywords: ["running program, app, task"],
      },
      weigh("processes"),
    ),
  );
};

const mediaIcon: Partial<Record<MediaAction, string>> = {
  PLAY: mdiPlay,
  PAUSE: mdiPause,
  NEXT: mdiSkipNext,
  PREVIOUS: mdiSkipPrevious,
};

/**
 * The safe actions: playing, pausing and skipping each media player, the
 * Android app's computers, and the theme and mode.
 */
const actions = (
  data: SearchData,
  weigh: (kind: Kind) => number,
): readonly Entry[] => {
  const mediaWeight =
    weigh("actions") * (weigh("media") > kindWeight.media ? aboutWeight : 1);

  const media = (
    action: MediaAction,
    player: { readonly id: string; readonly name: string },
    label: string,
    keywords: string,
  ) =>
    entry(
      "actions",
      {
        value: `act:media:${action}:${player.id}`,
        label: `${label} ${player.name}`,
        icon: mediaIcon[action] ?? mdiPlay,
        keywords: [keywords, "media, music, video"],
      },
      mediaWeight,
    );

  return [
    ...(data.modules.media?.players ?? []).flatMap((player) => [
      playing(player.status)
        ? media("PAUSE", player, "Pause", "pause, stop playing, hold")
        : media("PLAY", player, "Play", "play, resume, start playing"),
      // Skipping is turned off where the app is read only
      ...(player.is_next_enabled === true && readOnly === undefined
        ? [media("NEXT", player, "Next on", "skip, next track, forward")]
        : []),
      ...(player.is_previous_enabled === true && readOnly === undefined
        ? [
            media(
              "PREVIOUS",
              player,
              "Previous on",
              "back, previous track, rewind",
            ),
          ]
        : []),
    ]),

    ...(data.inApp
      ? [
          entry(
            "actions",
            {
              value: "act:computers",
              label: "Open your computers",
              icon: mdiServerNetwork,
              keywords: [
                "switch computer, other machines, add a computer, pair",
              ],
            },
            kindWeight.actions,
          ),
        ]
      : []),

    ...data.themes.map((theme) =>
      entry(
        "actions",
        {
          value: `act:theme:${theme.id}`,
          label: `Theme: ${theme.label}`,
          icon: mdiPalette,
          keywords: ["change theme, colours, look, appearance"],
        },
        kindWeight.actions,
      ),
    ),

    ...modes.map((mode) =>
      entry(
        "actions",
        {
          value: `act:mode:${mode.id}`,
          label: `Mode: ${mode.label}`,
          icon: mdiPalette,
          keywords: ["light or dark mode, appearance, look"],
        },
        kindWeight.actions,
      ),
    ),
  ];
};

/** The group a pasted link or ID's places show under. */
export const linkGroup = "This link or ID";

const macAddress = /^(?:[\da-f]{2}[:-]){5}[\da-f]{2}$/i;

/**
 * For a pasted link to one of the app's pages, or an ID it knows (a process
 * ID, a Bluetooth or network MAC address, an IP address, a disk's device or
 * mount point, or a service's ID), the places it has in the app, pinned
 * above everything. Anything else gives none.
 */
export const linkOptions = (
  query: string,
  data: Pick<SearchData, "pages" | "modules">,
  links: SearchLinks,
): readonly OptionItem[] => {
  const text = query.trim();

  if (text === "") return [];

  const pinned = (
    option: Omit<OptionItem, "group" | "pinned">,
  ): OptionItem => ({
    ...option,
    group: linkGroup,
    pinned: true,
  });

  const { modules } = data;
  const lower = text.toLowerCase();

  const page = pageOfLink(text, data.pages);

  const processes = /^\d+$/.test(text)
    ? (modules.processes ?? []).filter((process) => process.id === Number(text))
    : [];

  const bluetooth = macAddress.test(text)
    ? (modules.bluetooth?.devices ?? []).filter(
        (device) => device.address.toLowerCase() === lower,
      )
    : [];

  const system = modules.system;

  const isSystem =
    system !== undefined &&
    [system.mac_address, system.ip_address_4, system.ip_address_6, system.uuid]
      .filter((value) => value !== "")
      .some((value) => value.toLowerCase() === lower);

  const networks = (modules.networks?.networks ?? []).filter(
    (network) =>
      network.name !== null &&
      network.addresses.some(
        (address) => address.address?.toLowerCase() === lower,
      ),
  );

  const partitions = (modules.disks?.devices ?? []).flatMap((disk) =>
    disk.partitions.filter(
      (partition) =>
        partition.device === text || partition.mount_point === text,
    ),
  );

  const services = (modules.services?.items ?? []).filter(
    (item) => item.id === text || `${item.provider}/${item.id}` === text,
  );

  return [
    ...(page === undefined
      ? []
      : [
          pinned({
            value: `go:${page.path}`,
            label: `Open ${page.label}`,
            icon: page.icon,
            description: page.path,
          }),
        ]),
    ...processes.map((process) =>
      pinned({
        value: `go:${links.module("processes", process.name ?? text)}`,
        label: `Process ${process.name ?? text}`,
        icon: mdiApplicationCogOutline,
        description: `PID ${process.id}`,
      }),
    ),
    ...bluetooth.map((device) =>
      pinned({
        value: `go:${links.module("bluetooth")}`,
        label: device.name,
        icon: mdiBluetooth,
        description: device.connected ? "Connected" : "Not connected",
      }),
    ),
    ...(isSystem
      ? [
          pinned({
            value: `go:${links.module("system")}`,
            label: system.hostname,
            icon: mdiServerNetwork,
            description: "This computer",
          }),
        ]
      : []),
    ...networks.map((network) =>
      pinned({
        value: `go:${links.module("networks", network.name ?? "")}`,
        label: network.name ?? text,
        icon: mdiLan,
        description: "Network interface",
      }),
    ),
    ...partitions.map((partition) =>
      pinned({
        value: `go:${links.module("disks", partition.mount_point)}`,
        label: partition.mount_point,
        icon: mdiHarddisk,
        description: partition.device,
      }),
    ),
    ...services.map((item) =>
      pinned({
        value: `go:${links.module("services", item.label)}`,
        label: item.label,
        icon: mdiListStatus,
        description: item.health,
      }),
    ),
  ];
};

/** Which page a link points at, leaving out its search and section. */
const pageAt = (url: URL): string => {
  const location = parse(url);

  return location.name === "module" ? location.params.module : location.name;
};

/**
 * The page a pasted link points at, from any copy of the web client: its
 * path, search and hash, if its path is one of the pages'.
 */
const pageOfLink = (
  text: string,
  pages: readonly SearchPage[],
):
  | { readonly label: string; readonly icon: string; readonly path: string }
  | undefined => {
  if (!/^https?:\/\//i.test(text)) return undefined;

  let url: URL;

  try {
    url = new URL(text);
  } catch {
    return undefined;
  }

  // With `#` addresses a link names its page after the #
  if (hashRouting && !url.hash.startsWith("#/")) return undefined;

  const linked = pageAt(url);

  const page = pages.find(
    (candidate) => pageAt(new URL(candidate.href, url)) === linked,
  );

  return page === undefined
    ? undefined
    : {
        label: page.label,
        icon: page.icon,
        path: `${url.pathname}${url.search}${url.hash}`,
      };
};
