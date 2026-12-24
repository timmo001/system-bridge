import type { NotificationEvent } from "@timmo001/effect-system-bridge";

import type { Plain } from "./offsets";

/** Notifications sent in turn while the page is open. */
export const notifications: readonly Plain<NotificationEvent>[] = [
  { id: 1, title: "Backup started", message: "Example backup is running" },
  { id: 2, title: "Sync needs a look", message: "One file was not copied" },
];
