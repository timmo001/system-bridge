import type { Release } from "~/lib/releases";

import { iso, DAY, type Plain } from "./offsets";

export const releases: readonly Plain<Release>[] = [
  {
    version: "5.0.0",
    name: "5.0.0",
    publishedAt: iso(-12 * DAY),
    url: "https://github.com/timmo001/system-bridge/releases",
    notes: "## Highlights\n\n- A made-up release, to show this page",
    newer: false,
    installed: true,
  },
];
