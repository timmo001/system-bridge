import { seconds, DAY, HOUR, MINUTE } from "./offsets";
import type { ModuleData } from "./types";

const update = (name: string, current: string, version: string) => ({
  name,
  version,
  current_version: current,
});

export const system: ModuleData<"system"> = {
  boot_time: seconds(-3 * DAY),
  // Seconds since `boot_time`, so the two must agree
  uptime: (3 * DAY) / 1000,
  fqdn: "workstation.example.test",
  hostname: "Workstation",
  kernel_version: "6.18.2-arch1-1",
  ip_address_4: "192.0.2.10",
  ip_address_6: "2001:db8::10",
  mac_address: "00:00:5e:00:53:01",
  // The distribution, as a computer reports it. A rolling one has no version
  platform_version: "",
  platform: "arch",
  power_usage: 96,
  users: [
    {
      name: "demo",
      active: true,
      terminal: "tty1",
      host: "",
      started: seconds(-3 * DAY + MINUTE),
      pid: 1180,
    },
    {
      name: "demo",
      active: false,
      terminal: "pts/3",
      host: "192.0.2.30",
      started: seconds(-25 * MINUTE),
      pid: 3600,
    },
  ],
  uuid: "00000000-0000-4000-8000-000000000000",
  version: "5.0.0",
  camera_usage: [],
  // Discord is in a call
  microphone_usage: ["Discord"],
  pending_reboot: false,
  package_updates: 4,
  package_update_list: [
    update("firefox", "146.0-1", "146.0.1-1"),
    update("hyprland", "0.50.0-1", "0.50.1-1"),
    update("neovim", "0.11.5-1", "0.11.6-1"),
    update("pipewire", "1.4.9-1", "1.4.10-1"),
  ],
  run_mode: "standalone",
  version_latest_url:
    "https://github.com/timmo001/system-bridge/releases/tag/5.0.0",
  version_latest: "5.0.0",
  version_newer_available: false,
  device_info: {
    manufacturer: "Example",
    model: "Workstation",
    version: "1",
    board_vendor: "Example",
    board_name: "Example Board",
    bios_vendor: "Example",
    bios_version: "1.0",
    chassis_type: "Laptop",
  },
  // The same fault as the service that needs attention
  failed_units: [
    {
      name: "example-mirror.service",
      description: "Example package mirror",
      scope: "user",
      load_state: "loaded",
      result: "exit-code",
      since: seconds(-3 * HOUR),
    },
  ],
  idle_time: 12,
  locked: false,
  power_profile: "balanced",
  power_profiles: ["power-saver", "balanced", "performance"],
  keep_awake: false,
  keep_awake_until: null,
};
