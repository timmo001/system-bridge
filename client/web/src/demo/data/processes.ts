import { seconds, DAY, HOUR, MINUTE } from "./offsets";
import type { ModuleData } from "./types";

interface Running {
  readonly parent?: number;
  readonly path?: string;
  readonly status?: "running" | "sleeping" | "idle";
  readonly user?: string;
  readonly directory?: string;
  readonly age?: number;
}

/** A process: `memory` is a fraction of all of it, not a percentage. */
const process = (
  id: number,
  name: string,
  cpu: number,
  memory: number,
  {
    parent = 1,
    path = `/usr/bin/${name}`,
    status = "sleeping",
    user = "demo",
    directory = user === "demo" ? "/home/demo" : "/",
    age = 3 * DAY - MINUTE,
  }: Running = {},
) => ({
  id,
  parent,
  name,
  cpu_usage: cpu,
  created: seconds(-age),
  memory_usage: memory,
  path,
  status,
  username: user,
  working_directory: directory,
});

const root = { user: "root" };

export const processes: ModuleData<"processes"> = [
  process(1, "systemd", 0.1, 0.0004, {
    ...root,
    parent: 0,
    path: "/usr/lib/systemd/systemd",
    age: 3 * DAY,
  }),
  process(410, "systemd-journald", 0.2, 0.0021, {
    ...root,
    path: "/usr/lib/systemd/systemd-journald",
  }),
  process(612, "NetworkManager", 0.1, 0.0009, root),
  process(640, "bluetoothd", 0, 0.0003, {
    ...root,
    path: "/usr/lib/bluetooth/bluetoothd",
  }),
  process(702, "dockerd", 0.1, 0.0036, root),
  process(890, "sshd", 0, 0.0003, root),
  process(1180, "Hyprland", 2.6, 0.0118, { status: "running" }),
  process(1204, "quickshell", 1.1, 0.0142, { parent: 1180 }),
  process(1230, "pipewire", 0.9, 0.0016),
  process(1236, "wireplumber", 0.2, 0.0011),
  process(1250, "system-bridge", 0.6, 0.0042, { status: "running" }),
  process(1262, "rsync", 1.4, 0.0009, { parent: 1270, age: 2 * MINUTE }),
  process(1270, "backup.sh", 0, 0.0001, {
    path: "/home/demo/.local/bin/backup.sh",
    age: 2 * MINUTE,
  }),
  process(1284, "ydotoold", 0, 0.0002, root),
  process(1300, "hypridle", 0, 0.0004, { parent: 1180 }),
  process(1302, "swaybg", 0, 0.0017, { parent: 1180 }),
  process(2101, "alacritty", 0.3, 0.0044, {
    parent: 1180,
    age: 5 * HOUR,
  }),
  process(2112, "bash", 0, 0.0002, {
    parent: 2101,
    directory: "/home/demo/notes",
    age: 5 * HOUR,
  }),
  process(2140, "nvim", 0.4, 0.0079, {
    parent: 2112,
    directory: "/home/demo/notes",
    age: 4 * HOUR,
  }),
  process(2201, "alacritty", 0.4, 0.0043, {
    parent: 1180,
    age: 3 * HOUR,
  }),
  process(2231, "btop", 1.2, 0.0011, {
    parent: 2201,
    status: "running",
    age: 3 * HOUR,
  }),
  process(2400, "firefox", 4.8, 0.0742, {
    parent: 1180,
    path: "/usr/lib/firefox/firefox",
    status: "running",
    age: 4 * HOUR,
  }),
  process(2460, "Web Content", 2.3, 0.0386, {
    parent: 2400,
    path: "/usr/lib/firefox/firefox",
    age: 4 * HOUR,
  }),
  process(2475, "Isolated Web Co", 0.8, 0.0241, {
    parent: 2400,
    path: "/usr/lib/firefox/firefox",
    age: 2 * HOUR,
  }),
  process(2800, "Discord", 2.9, 0.0453, {
    parent: 1180,
    path: "/opt/discord/Discord",
    age: 2 * HOUR,
  }),
  process(3100, "strawberry", 1.7, 0.0214, {
    parent: 1180,
    status: "running",
    age: 90 * MINUTE,
  }),
  process(3150, "jellyfin-mpv-shim", 0.1, 0.0062, {
    parent: 1180,
    age: 90 * MINUTE,
  }),
  process(3300, "nautilus", 0.1, 0.0128, {
    parent: 1180,
    age: 45 * MINUTE,
  }),
  process(3400, "alacritty", 0, 0.0041, {
    parent: 1180,
    age: 30 * MINUTE,
  }),
  process(3412, "bash", 0, 0.0002, { parent: 3400, age: 30 * MINUTE }),
  process(3600, "sshd-session", 0, 0.0006, {
    parent: 890,
    path: "/usr/lib/ssh/sshd-session",
    age: 25 * MINUTE,
  }),
  process(3720, "gvfsd", 0, 0.0005, { path: "/usr/lib/gvfsd" }),
  process(3810, "kworker/u32:1", 0.3, 0, {
    ...root,
    parent: 2,
    path: "",
    status: "idle",
    age: 12 * MINUTE,
  }),
];
