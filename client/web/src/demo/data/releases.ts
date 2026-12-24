import type { Release } from "~/lib/releases";

import { iso, DAY, type Plain } from "./offsets";

const release = (
  version: string,
  age: number,
  notes: string,
  installed = false,
): Plain<Release> => ({
  version,
  name: version,
  publishedAt: iso(-age * DAY),
  url: `https://github.com/timmo001/system-bridge/releases/tag/${version}`,
  notes,
  newer: false,
  installed,
});

export const releases: readonly Plain<Release>[] = [
  release(
    "5.0.0",
    12,
    `These notes are made up, to show this page.

## Highlights

- A Services page for backups, syncs and timers
- Controls for Bluetooth, audio devices and displays
- A theme picker in Settings

## Fixes

- Charts keep their history after the computer sleeps`,
    true,
  ),
  release(
    "4.9.0",
    41,
    `## Highlights

- Sensors and fans have charts of their own
- The command menu finds processes and Bluetooth devices

## Fixes

- A paused player no longer counts up`,
  ),
  release(
    "4.8.2",
    66,
    `## Fixes

- Disks mounted while running now show up
- Fewer wake-ups when nothing is listening`,
  ),
];
