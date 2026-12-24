import type { DiskMountsResponse } from "@timmo001/effect-system-bridge";

import { GiB, type Plain } from "./offsets";
import type { ModuleData } from "./types";

const root = {
  device: "/dev/nvme0n1p2",
  mount_point: "/",
  filesystem_type: "btrfs",
  category: "primary",
  usage: {
    total: 1000 * GiB,
    used: 412 * GiB,
    free: 588 * GiB,
    percent: 41.2,
  },
} as const;

const counters = {
  read_count: 812_000,
  write_count: 540_000,
  read_bytes: 210 * GiB,
  write_bytes: 96 * GiB,
  read_time: 120_000,
  write_time: 98_000,
  read_bytes_rate: 1_800_000,
  write_bytes_rate: 900_000,
};

export const disks: ModuleData<"disks"> = {
  devices: [
    {
      name: "nvme0n1",
      partitions: [
        {
          ...root,
          options: "rw,relatime",
          max_file_size: 255,
          max_path_length: 4096,
        },
      ],
      io_counters: counters,
      temperature: 41,
    },
  ],
  // Live updates make this the sum of the devices
  io_counters: counters,
};

export const diskMounts: Plain<DiskMountsResponse> = {
  primary: [root],
  secondary: { bind: [], squashfs: [] },
};
