import type { DiskMountsResponse } from "@timmo001/effect-system-bridge";

import { GiB, type Plain } from "./offsets";
import type { ModuleData } from "./types";

const mount = (
  device: string,
  mountPoint: string,
  filesystem: string,
  total: number,
  used: number,
  category: "primary" | "bind" | "squashfs" = "primary",
) => ({
  device,
  mount_point: mountPoint,
  filesystem_type: filesystem,
  category,
  usage: {
    total: total * GiB,
    used: used * GiB,
    free: (total - used) * GiB,
    percent: Math.round((used / total) * 1000) / 10,
  },
});

const boot = mount("/dev/nvme0n1p1", "/boot", "vfat", 2, 0.4);

const root = mount("/dev/nvme0n1p2", "/", "btrfs", 1000, 412);
const data = mount("/dev/nvme1n1p1", "/mnt/data", "ext4", 2000, 1740);

const backup = mount(
  "/dev/sda1",
  "/run/media/demo/Backup",
  "exfat",
  4000,
  1184,
);

const partition = (info: ReturnType<typeof mount>) => ({
  ...info,
  options: "rw,relatime",
  max_file_size: 255,
  max_path_length: 4096,
});

const counters = (
  read: number,
  written: number,
  readRate: number,
  writeRate: number,
) => ({
  read_count: read * 4100,
  write_count: written * 5600,
  read_bytes: read * GiB,
  write_bytes: written * GiB,
  read_time: read * 570,
  write_time: written * 1020,
  read_bytes_rate: readRate,
  write_bytes_rate: writeRate,
});

export const disks: ModuleData<"disks"> = {
  devices: [
    {
      name: "nvme0n1",
      partitions: [partition(boot), partition(root)],
      io_counters: counters(210, 96, 1_800_000, 900_000),
      temperature: 41,
    },
    {
      name: "nvme1n1",
      partitions: [partition(data)],
      io_counters: counters(84, 31, 420_000, 110_000),
      temperature: 36,
    },
    {
      name: "sda",
      partitions: [partition(backup)],
      io_counters: counters(6, 52, 0, 2_600_000),
      temperature: 31,
    },
  ],
  // Live updates make this the sum of the devices
  io_counters: null,
};

export const diskMounts: Plain<DiskMountsResponse> = {
  primary: [boot, root, data, backup],
  secondary: {
    bind: [mount("/dev/nvme1n1p1", "/srv/music", "ext4", 2000, 1740, "bind")],
    squashfs: [
      mount(
        "/dev/loop0",
        "/var/lib/example/image",
        "squashfs",
        1,
        1,
        "squashfs",
      ),
    ],
  },
};
