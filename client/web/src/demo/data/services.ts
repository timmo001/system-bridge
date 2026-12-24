import { milliseconds, HOUR, MINUTE } from "./offsets";
import type { ModuleData } from "./types";

export const services: ModuleData<"services"> = {
  providers: [{ id: "example", updated: milliseconds(0), error: null }],
  items: [
    {
      provider: "example",
      id: "backup",
      label: "Example backup",
      kind: "backup",
      health: "running",
      summary: "Copying files",
      busy: true,
      last_run: milliseconds(-2 * MINUTE),
      last_success: milliseconds(-24 * HOUR),
      next_run: milliseconds(22 * HOUR),
      progress: 64,
      stats: [
        {
          id: "size",
          label: "Size",
          value: 48_000_000_000,
          unit: null,
          kind: "size",
        },
      ],
      notes: [],
      lists: [],
      actions: [{ id: "run", label: "Run now", confirm: null, disabled: null }],
    },
    {
      provider: "example",
      id: "sync",
      label: "Example sync",
      kind: "sync",
      health: "warning",
      summary: "One file could not be copied",
      busy: false,
      last_run: milliseconds(-40 * MINUTE),
      last_success: milliseconds(-3 * HOUR),
      next_run: milliseconds(20 * MINUTE),
      progress: null,
      stats: [],
      notes: ["notes.md is open in another program"],
      lists: [],
      actions: [],
    },
  ],
  busy: [
    {
      provider: "example",
      item: "backup",
      label: "Example backup",
      since: milliseconds(-2 * MINUTE),
    },
  ],
  errors: [],
};
