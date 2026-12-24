import { seconds, HOUR } from "./offsets";
import type { ModuleData } from "./types";

export const processes: ModuleData<"processes"> = [
  {
    id: 2001,
    parent: 1,
    name: "example-editor",
    cpu_usage: 6.4,
    created: seconds(-5 * HOUR),
    // A fraction of the memory, not a percentage
    memory_usage: 0.082,
    path: "/usr/bin/example-editor",
    status: "running",
    username: "demo",
    working_directory: "/home/demo",
  },
  {
    id: 2002,
    parent: 1,
    name: "example-player",
    cpu_usage: 2.1,
    created: seconds(-2 * HOUR),
    memory_usage: 0.031,
    path: "/usr/bin/example-player",
    status: "sleeping",
    username: "demo",
    working_directory: "/home/demo",
  },
];
