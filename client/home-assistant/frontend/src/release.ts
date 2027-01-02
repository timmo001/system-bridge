/**
 * The oldest Home Assistant release the strategies support. 2026.10 has the
 * frontend's strategy `registryDependencies` and the System Bridge entities
 * the pages are built from.
 */
export const MINIMUM_RELEASE = "2026.10";

/**
 * The start of the key of each saved command's button, which Core adds for
 * each command in the System Bridge allowlist.
 */
export const COMMAND_KEY_PREFIX = "command_";

/**
 * Entities, by translation key, that Core adds after the minimum release, with
 * the release that adds them. They're only used once Home Assistant is at that
 * release. Entities named by their device class have no translation key, so
 * they go by the key in their unique ID instead.
 */
export const RELEASE_GATES = new Map([
  // Core #188678
  ["disk_device_read_rate", "2026.11"],
  ["disk_device_write_rate", "2026.11"],
  ["disk_read_rate", "2026.11"],
  ["disk_write_rate", "2026.11"],
  // Core #188569
  ["load_average", "2026.11"],
  ["load_average_5", "2026.11"],
  ["load_average_15", "2026.11"],
  // Core #188555
  ["network_download_rate", "2026.11"],
  ["network_upload_rate", "2026.11"],
  ["network_interface_download_rate", "2026.11"],
  ["network_interface_upload_rate", "2026.11"],
  ["network_interface_ssid", "2026.11"],
  ["network_interface_signal_strength", "2026.11"],
  ["network_interface_link_rate", "2026.11"],
  // Core #188564
  ["ac_connected", "2026.11"],
  ["battery_info", "2026.11"],
  ["battery_info_state", "2026.11"],
  ["battery_power", "2026.11"],
  ["battery_state", "2026.11"],
  ["battery_voltage", "2026.11"],
  // Core #189338
  ["display_brightness", "2026.12"],
  ["display_power", "2026.12"],
  // Core #189319
  ["gpu_decoder_usage_percentage", "2026.12"],
  ["gpu_encoder_usage_percentage", "2026.12"],
  ["gpu_fan_speed_percentage", "2026.12"],
  ["gpu_memory_total", "2026.12"],
  ["gpu_performance_state", "2026.12"],
  ["gpu_power_limit", "2026.12"],
  // Core #189326
  ["swap_used", "2026.12"],
  ["swap_used_percentage", "2026.12"],
  // Core #189331
  ["idle_time", "2026.12"],
  ["locked", "2026.12"],
  // Core #189489
  ["power_hibernate", "2026.12"],
  ["power_lock", "2026.12"],
  ["power_logout", "2026.12"],
  ["power_restart", "2026.12"],
  ["power_shutdown", "2026.12"],
  ["power_sleep", "2026.12"],
  // Core #189509, full media player
  ["audio", "2026.12"],
  ["audio_input", "2026.12"],
  ["audio_input_mute", "2026.12"],
  ["audio_input_volume", "2026.12"],
  ["audio_output", "2026.12"],
  // Core #189544
  ["keep_awake", "2026.12"],
  ["power_profile", "2026.12"],
  // Core #191285
  ["notification", "2026.12"],
  // Core #200729
  ["power", "2027.2"],
  // Saved command buttons, keyed `command_<id>`, so gated by this prefix
  [COMMAND_KEY_PREFIX, "2026.12"],
  // Core #199924
  ["services_busy", "2027.1"],
  // Core #200689
  ["service_health", "2027.1"],
]);

/**
 * The release that adds an entity, by its translation key, or by the key in
 * its unique ID when it has none.
 */
export const entityRelease = (translationKey: string | null, key: string) =>
  RELEASE_GATES.get(
    translationKey ??
      (key.startsWith(COMMAND_KEY_PREFIX) ? COMMAND_KEY_PREFIX : key),
  );

/** The year and month of a version, such as `2026.11.0b2` or `2026.11.0.dev0`. */
const yearMonth = (version: string) => {
  const [year = 0, month = 0] = version
    .split(".")
    .map((part) => Number.parseInt(part, 10));

  return year * 100 + month;
};

/**
 * Whether Home Assistant's version is at least a release. Betas and
 * development builds count as their release.
 */
export const isAtLeast = (version: string, release: string) =>
  yearMonth(version) >= yearMonth(release);

/**
 * The earliest of some releases, since a section or page shows once any of
 * its entities do. Nothing when one of them is in every supported release.
 */
const earliest = (releases: readonly (string | undefined)[]) =>
  releases.reduce<string | undefined>(
    (first, release) =>
      first === undefined || release === undefined
        ? undefined
        : yearMonth(release) < yearMonth(first)
          ? release
          : first,
    releases[0],
  );

const gatedSection = (section: string, ...keys: string[]) =>
  [section, earliest(keys.map((key) => RELEASE_GATES.get(key)))] as const;

/**
 * Sections whose entities are all in RELEASE_GATES, by the keys they show,
 * with the release that adds them. The editors hide them before then, as
 * they'd be empty.
 */
export const SECTION_RELEASES = new Map([
  gatedSection("audio", "audio"),
  gatedSection("audio-outputs", "audio", "audio_output"),
  gatedSection(
    "audio-inputs",
    "audio_input",
    "audio_input_mute",
    "audio_input_volume",
  ),
  gatedSection("device-batteries", "battery_info", "battery_info_state"),
  gatedSection(
    "disk-activity",
    "disk_read_rate",
    "disk_write_rate",
    "disk_device_read_rate",
    "disk_device_write_rate",
  ),
  gatedSection("network", "network_download_rate", "network_upload_rate"),
  gatedSection(
    "network-activity",
    "network_download_rate",
    "network_upload_rate",
  ),
  gatedSection(
    "interface",
    "network_interface_download_rate",
    "network_interface_upload_rate",
    "network_interface_ssid",
    "network_interface_signal_strength",
    "network_interface_link_rate",
  ),
  gatedSection("desktop", "locked", "idle_time"),
  gatedSection(
    "power-commands",
    "power_lock",
    "power_logout",
    "power_sleep",
    "power_hibernate",
    "power_restart",
    "power_shutdown",
  ),
  gatedSection("saved-commands", COMMAND_KEY_PREFIX),
  gatedSection("notifications", "notification"),
  gatedSection("power", "power_profile", "keep_awake", "power"),
  gatedSection("services", "services_busy", "service_health"),
]);

const gatedPage = (page: string, ...sections: string[]) =>
  [
    page,
    earliest(sections.map((section) => SECTION_RELEASES.get(section))),
  ] as const;

/** Pages whose sections are all in SECTION_RELEASES, with the release that adds them. */
export const PAGE_RELEASES = new Map([
  gatedPage("audio", "audio-outputs", "audio-inputs"),
  gatedPage("desktop", "desktop"),
  gatedPage("networks", "network-activity", "interface"),
  gatedPage("services", "services"),
]);
