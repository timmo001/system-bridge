import { GiB } from "./offsets";
import type { ModuleData } from "./types";

export const memory: ModuleData<"memory"> = {
  swap: {
    total: 8 * GiB,
    used: 0.5 * GiB,
    free: 7.5 * GiB,
    percent: 6.25,
    sin: 96 * 1024 * 1024,
    sout: 384 * 1024 * 1024,
  },
  virtual: {
    total: 32 * GiB,
    available: 18 * GiB,
    percent: 43.75,
    used: 14 * GiB,
    free: 11 * GiB,
    active: 14 * GiB,
    inactive: 2 * GiB,
    buffers: 1 * GiB,
    cached: 6 * GiB,
    wired: null,
    shared: 0.75 * GiB,
  },
};
