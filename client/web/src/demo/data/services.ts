import { milliseconds, DAY, HOUR, MINUTE, type Offset } from "./offsets";
import type { ModuleData } from "./types";

type Item = ModuleData<"services">["items"][number];

type Service = Pick<Item, "provider" | "id" | "label" | "kind" | "health"> &
  Partial<Item>;

const service = (fields: Service): Item => ({
  summary: null,
  busy: false,
  last_run: null,
  last_success: null,
  next_run: null,
  progress: null,
  stats: [],
  notes: [],
  lists: [],
  actions: [],
  ...fields,
});

const stat = (
  id: string,
  label: string,
  value: number | Offset,
  kind: "duration" | "size" | "timestamp" | "count",
) => ({ id, label, value, unit: null, kind });

const action = (
  id: string,
  label: string,
  confirm: string | null = null,
  disabled: string | null = null,
) => ({ id, label, confirm, disabled });

export const services: ModuleData<"services"> = {
  providers: [
    { id: "backups", updated: milliseconds(0), error: null },
    { id: "units", updated: milliseconds(0), error: null },
  ],
  items: [
    service({
      provider: "backups",
      id: "home",
      label: "Home backup",
      kind: "backup",
      health: "running",
      summary: "Copying /home/demo to Backup",
      busy: true,
      last_run: milliseconds(-2 * MINUTE),
      last_success: milliseconds(-DAY),
      next_run: milliseconds(DAY - 2 * MINUTE),
      // A fraction of the way through
      progress: 0.64,
      stats: [
        stat("size", "Size", 48_300_000_000, "size"),
        stat("files", "Files", 128_450, "count"),
        // In seconds, unlike the times
        stat("took", "Last took", 14 * 60, "duration"),
      ],
      actions: [
        action("run", "Run now", null, "Already running"),
        action("stop", "Stop", "Stop this backup part way through?"),
      ],
    }),
    service({
      provider: "units",
      id: "mirror",
      label: "Example package mirror",
      kind: "sync",
      health: "failed",
      summary: "The mirror couldn't be reached",
      last_run: milliseconds(-3 * HOUR),
      last_success: milliseconds(-27 * HOUR),
      next_run: milliseconds(3 * HOUR),
      notes: ["example-mirror.service stopped with exit code 1"],
      actions: [action("retry", "Run again")],
    }),
    service({
      provider: "backups",
      id: "snapshot",
      label: "System snapshot",
      kind: "backup",
      health: "ok",
      summary: "5 snapshots kept",
      last_run: milliseconds(-9 * HOUR),
      last_success: milliseconds(-9 * HOUR),
      next_run: milliseconds(15 * HOUR),
      stats: [
        stat("size", "Size", 6_200_000_000, "size"),
        stat("oldest", "Oldest", milliseconds(-4 * DAY), "timestamp"),
      ],
      lists: [
        {
          id: "snapshots",
          label: "Recent snapshots",
          items: [
            { label: "Before the last update", value: "1.4 GB" },
            { label: "Daily", value: "1.2 GB" },
            { label: "Weekly", value: "3.6 GB" },
          ],
        },
      ],
      actions: [action("run", "Take a snapshot")],
    }),
    service({
      provider: "units",
      id: "music",
      label: "Music library sync",
      kind: "sync",
      health: "paused",
      summary: "Paused while on battery or in a call",
      last_run: milliseconds(-5 * HOUR),
      last_success: milliseconds(-5 * HOUR),
      actions: [action("resume", "Resume")],
    }),
    service({
      provider: "units",
      id: "disk-check",
      label: "Disk health check",
      kind: "check",
      health: "ok",
      summary: "3 drives healthy",
      last_run: milliseconds(-2 * DAY),
      last_success: milliseconds(-2 * DAY),
      next_run: milliseconds(5 * DAY),
      stats: [stat("drives", "Drives", 3, "count")],
      actions: [action("run", "Check now")],
    }),
    service({
      provider: "units",
      id: "certificate",
      label: "Certificate renewal",
      kind: "timer",
      health: "ok",
      summary: "workstation.example.test is valid for 61 more days",
      last_run: milliseconds(-7 * HOUR),
      last_success: milliseconds(-7 * HOUR),
      next_run: milliseconds(17 * HOUR),
    }),
  ],
  busy: [
    {
      provider: "backups",
      item: "home",
      label: "Home backup",
      since: milliseconds(-2 * MINUTE),
    },
  ],
  errors: [],
};
