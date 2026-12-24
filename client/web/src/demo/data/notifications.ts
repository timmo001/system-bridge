import type { NotificationEvent } from "@timmo001/effect-system-bridge";

import type { Plain } from "./offsets";

/** Notifications sent in turn while the page is open. */
export const notifications: readonly Plain<NotificationEvent>[] = [
  {
    id: 1,
    title: "Backup started",
    message: "Home backup is copying to Backup",
  },
  {
    id: 2,
    title: "Mirror failed",
    message: "Example package mirror couldn't be reached",
  },
  { id: 3, title: "Updates ready", message: "4 packages can be updated" },
  { id: 4, title: "Disk filling up", message: "/mnt/data is 87% full" },
];
