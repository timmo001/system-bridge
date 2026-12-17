// Auto-generated file. Do not edit manually.
// Generated from backend types in types/ directory

import { Effect, Schema } from "effect";

// An older backend leaves out a nullable field added since, so a missing key
// decodes as null
const NullOrMissing = <S extends Schema.Top>(schema: S) =>
  Schema.NullOr(schema).pipe(
    Schema.withDecodingDefaultKey(Effect.succeed(null)),
  );

export const BatteryScope = Schema.Literals(["system", "device"]);

export type BatteryScope = typeof BatteryScope.Type;

export const BatteryState = Schema.Literals([
  "charging",
  "discharging",
  "full",
  "not_charging",
  "empty",
  "unknown",
]);

export type BatteryState = typeof BatteryState.Type;

export const CameraControlType = Schema.Literals([
  "integer",
  "boolean",
  "menu",
]);

export type CameraControlType = typeof CameraControlType.Type;

export const DesktopCompositor = Schema.Literals([
  "hyprland",
  "wayland",
  "windows",
]);

export type DesktopCompositor = typeof DesktopCompositor.Type;

export const DiskMountCategory = Schema.Literals([
  "primary",
  "bind",
  "squashfs",
]);

export type DiskMountCategory = typeof DiskMountCategory.Type;

export const DisplayPowerState = Schema.Literals([
  "on",
  "standby",
  "suspend",
  "off",
]);

export type DisplayPowerState = typeof DisplayPowerState.Type;

export const HyprlandDirection = Schema.Literals([
  "down",
  "left",
  "right",
  "up",
]);

export type HyprlandDirection = typeof HyprlandDirection.Type;

export const HyprlandDispatcher = Schema.Literals([
  "center_window",
  "cycle_next_window",
  "cycle_previous_window",
  "group_next",
  "group_previous",
  "lock_group",
  "lock_groups",
  "move_focus",
  "swap_window",
  "toggle_group",
  "toggle_split",
  "unlock_group",
  "unlock_groups",
]);

export type HyprlandDispatcher = typeof HyprlandDispatcher.Type;

export const HyprlandFullscreenMode = Schema.Literals([
  "fullscreen",
  "maximised",
  "none",
]);

export type HyprlandFullscreenMode = typeof HyprlandFullscreenMode.Type;

export const HyprlandOptionType = Schema.Literals([
  "bool",
  "int",
  "float",
  "string",
  "vec2",
  "css",
  "gradient",
  "custom",
]);

export type HyprlandOptionType = typeof HyprlandOptionType.Type;

export const HyprlandScreencastType = Schema.Literals([
  "monitor",
  "region",
  "window",
]);

export type HyprlandScreencastType = typeof HyprlandScreencastType.Type;

export const ModuleName = Schema.Literals([
  "audio",
  "battery",
  "bluetooth",
  "cameras",
  "cpu",
  "desktop",
  "disks",
  "discord",
  "displays",
  "gpus",
  "media",
  "memory",
  "networks",
  "processes",
  "sensors",
  "services",
  "system",
]);

export type ModuleName = typeof ModuleName.Type;

export const OmarchyAction = Schema.Literals(["close", "open", "toggle"]);

export type OmarchyAction = typeof OmarchyAction.Type;

export const PowerState = Schema.Literals([
  "sleeping",
  "shutting_down",
  "resumed",
]);

export type PowerState = typeof PowerState.Type;

export const RunMode = Schema.Literals(["standalone"]);

export type RunMode = typeof RunMode.Type;

export const ServiceHealth = Schema.Literals([
  "failed",
  "missing",
  "inactive",
  "stale",
  "degraded",
  "warning",
  "running",
  "paused",
  "ok",
]);

export type ServiceHealth = typeof ServiceHealth.Type;

export const ServiceStatKind = Schema.Literals([
  "duration",
  "size",
  "timestamp",
  "count",
]);

export type ServiceStatKind = typeof ServiceStatKind.Type;

export const AudioApp = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  title: NullOrMissing(Schema.String),
  volume: NullOrMissing(Schema.Finite),
  muted: NullOrMissing(Schema.Boolean),
  playing: Schema.Boolean,
  output: NullOrMissing(Schema.String),
});

export interface AudioApp extends Schema.Schema.Type<typeof AudioApp> {}

export const AudioDevice = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  volume: NullOrMissing(Schema.Finite),
  muted: NullOrMissing(Schema.Boolean),
  default: Schema.Boolean,
});

export interface AudioDevice extends Schema.Schema.Type<typeof AudioDevice> {}

export const AudioData = Schema.Struct({
  outputs: Schema.Array(AudioDevice),
  inputs: Schema.Array(AudioDevice),
  apps: Schema.Array(AudioApp),
});

export interface AudioData extends Schema.Schema.Type<typeof AudioData> {}

export const BatteryInfo = Schema.Struct({
  name: Schema.String,
  model: NullOrMissing(Schema.String),
  serial: NullOrMissing(Schema.String),
  scope: BatteryScope,
  state: BatteryState,
  percentage: NullOrMissing(Schema.Finite),
  time_remaining: NullOrMissing(Schema.Finite),
  power: NullOrMissing(Schema.Finite),
  voltage: NullOrMissing(Schema.Finite),
});

export interface BatteryInfo extends Schema.Schema.Type<typeof BatteryInfo> {}

export const BatteryData = Schema.Struct({
  is_charging: NullOrMissing(Schema.Boolean),
  percentage: NullOrMissing(Schema.Finite),
  time_remaining: NullOrMissing(Schema.Finite),
  state: NullOrMissing(BatteryState),
  power: NullOrMissing(Schema.Finite),
  voltage: NullOrMissing(Schema.Finite),
  ac_connected: NullOrMissing(Schema.Boolean),
  batteries: Schema.Array(BatteryInfo),
});

export interface BatteryData extends Schema.Schema.Type<typeof BatteryData> {}

export const BluetoothDevice = Schema.Struct({
  address: Schema.String,
  name: Schema.String,
  type: NullOrMissing(Schema.String),
  connected: Schema.Boolean,
});

export interface BluetoothDevice extends Schema.Schema.Type<
  typeof BluetoothDevice
> {}

export const BluetoothData = Schema.Struct({
  devices: Schema.Array(BluetoothDevice),
  powered: NullOrMissing(Schema.Boolean),
});

export interface BluetoothData extends Schema.Schema.Type<
  typeof BluetoothData
> {}

export const CPUFrequency = Schema.Struct({
  current: NullOrMissing(Schema.Finite),
  min: NullOrMissing(Schema.Finite),
  max: NullOrMissing(Schema.Finite),
});

export interface CPUFrequency extends Schema.Schema.Type<typeof CPUFrequency> {}

export const CPUTimes = Schema.Struct({
  user: NullOrMissing(Schema.Finite),
  system: NullOrMissing(Schema.Finite),
  idle: NullOrMissing(Schema.Finite),
  interrupt: NullOrMissing(Schema.Finite),
  dpc: NullOrMissing(Schema.Finite),
});

export interface CPUTimes extends Schema.Schema.Type<typeof CPUTimes> {}

export const PerCPU = Schema.Struct({
  id: Schema.Finite,
  frequency: NullOrMissing(CPUFrequency),
  power: NullOrMissing(Schema.Finite),
  times: NullOrMissing(CPUTimes),
  times_percent: NullOrMissing(CPUTimes),
  usage: NullOrMissing(Schema.Finite),
  voltage: NullOrMissing(Schema.Finite),
});

export interface PerCPU extends Schema.Schema.Type<typeof PerCPU> {}

export const CPUStats = Schema.Struct({
  ctx_switches: NullOrMissing(Schema.Finite),
  interrupts: NullOrMissing(Schema.Finite),
  soft_interrupts: NullOrMissing(Schema.Finite),
  syscalls: NullOrMissing(Schema.Finite),
});

export interface CPUStats extends Schema.Schema.Type<typeof CPUStats> {}

export const CPUData = Schema.Struct({
  count: NullOrMissing(Schema.Finite),
  name: NullOrMissing(Schema.String),
  vendor: NullOrMissing(Schema.String),
  family: NullOrMissing(Schema.String),
  frequency: NullOrMissing(CPUFrequency),
  load_average: NullOrMissing(Schema.Finite),
  load_average_5: NullOrMissing(Schema.Finite),
  load_average_15: NullOrMissing(Schema.Finite),
  per_cpu: Schema.Array(PerCPU),
  power: NullOrMissing(Schema.Finite),
  stats: NullOrMissing(CPUStats),
  temperature: NullOrMissing(Schema.Finite),
  times: NullOrMissing(CPUTimes),
  times_percent: NullOrMissing(CPUTimes),
  usage: NullOrMissing(Schema.Finite),
  voltage: NullOrMissing(Schema.Finite),
});

export interface CPUData extends Schema.Schema.Type<typeof CPUData> {}

export const CameraFormat = Schema.Struct({
  format: Schema.String,
  name: Schema.String,
  width: Schema.Finite,
  height: Schema.Finite,
});

export interface CameraFormat extends Schema.Schema.Type<typeof CameraFormat> {}

export const CameraSize = Schema.Struct({
  width: Schema.Finite,
  height: Schema.Finite,
});

export interface CameraSize extends Schema.Schema.Type<typeof CameraSize> {}

export const CameraControlOption = Schema.Struct({
  value: Schema.Finite,
  name: Schema.String,
});

export interface CameraControlOption extends Schema.Schema.Type<
  typeof CameraControlOption
> {}

export const CameraControl = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  group: Schema.String,
  type: CameraControlType,
  value: Schema.Finite,
  minimum: Schema.Finite,
  maximum: Schema.Finite,
  step: Schema.Finite,
  default: Schema.Finite,
  options: Schema.Array(CameraControlOption),
  inactive: Schema.Boolean,
  read_only: Schema.Boolean,
});

export interface CameraControl extends Schema.Schema.Type<
  typeof CameraControl
> {}

export const Camera = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  device: Schema.String,
  driver: NullOrMissing(Schema.String),
  format: NullOrMissing(CameraFormat),
  formats: Schema.Array(CameraFormat),
  sizes: Schema.Array(CameraSize),
  controls: Schema.Array(CameraControl),
});

export interface Camera extends Schema.Schema.Type<typeof Camera> {}

export const CameraPicture = Schema.Struct({
  id: Schema.String,
  content_type: Schema.String,
  image: Schema.String,
});

export interface CameraPicture extends Schema.Schema.Type<
  typeof CameraPicture
> {}

export const CamerasData = Schema.Struct({
  cameras: Schema.Array(Camera),
});

export interface CamerasData extends Schema.Schema.Type<typeof CamerasData> {}

export const ClipboardText = Schema.Struct({
  text: Schema.String,
});

export interface ClipboardText extends Schema.Schema.Type<
  typeof ClipboardText
> {}

export const CommandPrefab = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  description: Schema.String,
  available: Schema.Boolean,
  command: Schema.String,
  arguments: Schema.Array(Schema.String),
  reason: Schema.String,
});

export interface CommandPrefab extends Schema.Schema.Type<
  typeof CommandPrefab
> {}

export const DesktopKeyboard = Schema.Struct({
  layout: NullOrMissing(Schema.String),
  name: NullOrMissing(Schema.String),
  layouts: Schema.Array(Schema.String),
});

export interface DesktopKeyboard extends Schema.Schema.Type<
  typeof DesktopKeyboard
> {}

export const DesktopWindow = Schema.Struct({
  id: Schema.String,
  app: NullOrMissing(Schema.String),
  title: NullOrMissing(Schema.String),
  pid: NullOrMissing(Schema.Finite),
  workspace: NullOrMissing(Schema.String),
  display: NullOrMissing(Schema.String),
  x: NullOrMissing(Schema.Finite),
  y: NullOrMissing(Schema.Finite),
  width: NullOrMissing(Schema.Finite),
  height: NullOrMissing(Schema.Finite),
  focused: Schema.Boolean,
  fullscreen: NullOrMissing(Schema.Boolean),
  maximised: NullOrMissing(Schema.Boolean),
  minimised: NullOrMissing(Schema.Boolean),
  floating: NullOrMissing(Schema.Boolean),
  urgent: NullOrMissing(Schema.Boolean),
  inhibiting_idle: NullOrMissing(Schema.Boolean),
  content_type: NullOrMissing(Schema.String),
});

export interface DesktopWindow extends Schema.Schema.Type<
  typeof DesktopWindow
> {}

export const DesktopWorkspace = Schema.Struct({
  id: Schema.String,
  name: NullOrMissing(Schema.String),
  display: NullOrMissing(Schema.String),
  active: Schema.Boolean,
  focused: Schema.Boolean,
  special: NullOrMissing(Schema.Boolean),
  windows: NullOrMissing(Schema.Finite),
  fullscreen: NullOrMissing(Schema.Boolean),
});

export interface DesktopWorkspace extends Schema.Schema.Type<
  typeof DesktopWorkspace
> {}

export const HyprlandVersion = Schema.Struct({
  version: Schema.String,
  tag: Schema.String,
  commit: Schema.String,
  branch: Schema.String,
  config_provider: NullOrMissing(Schema.String),
  backend: NullOrMissing(Schema.String),
});

export interface HyprlandVersion extends Schema.Schema.Type<
  typeof HyprlandVersion
> {}

export const HyprlandScreencast = Schema.Struct({
  type: HyprlandScreencastType,
  display: NullOrMissing(Schema.String),
  window: NullOrMissing(Schema.String),
});

export interface HyprlandScreencast extends Schema.Schema.Type<
  typeof HyprlandScreencast
> {}

export const HyprlandReserved = Schema.Struct({
  top: Schema.Finite,
  right: Schema.Finite,
  bottom: Schema.Finite,
  left: Schema.Finite,
});

export interface HyprlandReserved extends Schema.Schema.Type<
  typeof HyprlandReserved
> {}

export const HyprlandLayers = Schema.Struct({
  background: Schema.Array(Schema.String),
  bottom: Schema.Array(Schema.String),
  top: Schema.Array(Schema.String),
  overlay: Schema.Array(Schema.String),
});

export interface HyprlandLayers extends Schema.Schema.Type<
  typeof HyprlandLayers
> {}

export const HyprlandDisplay = Schema.Struct({
  scale: Schema.Finite,
  transform: Schema.Finite,
  vrr: Schema.Boolean,
  tearing: Schema.Boolean,
  direct_scanout: Schema.Boolean,
  colour_preset: NullOrMissing(Schema.String),
  format: NullOrMissing(Schema.String),
  dpms: Schema.Boolean,
  mirror_of: NullOrMissing(Schema.String),
  reserved: HyprlandReserved,
  special_workspace: NullOrMissing(Schema.String),
  layers: HyprlandLayers,
});

export interface HyprlandDisplay extends Schema.Schema.Type<
  typeof HyprlandDisplay
> {}

export const HyprlandKeyboard = Schema.Struct({
  name: Schema.String,
  layouts: Schema.Array(Schema.String),
  variant: NullOrMissing(Schema.String),
  options: NullOrMissing(Schema.String),
  active_layout: Schema.Finite,
  active_keymap: NullOrMissing(Schema.String),
  main: Schema.Boolean,
});

export interface HyprlandKeyboard extends Schema.Schema.Type<
  typeof HyprlandKeyboard
> {}

export const HyprlandMouse = Schema.Struct({
  name: Schema.String,
  speed: Schema.Finite,
  scroll_factor: Schema.Finite,
});

export interface HyprlandMouse extends Schema.Schema.Type<
  typeof HyprlandMouse
> {}

export const HyprlandBind = Schema.Struct({
  modifiers: Schema.Array(Schema.String),
  key: Schema.String,
  submap: NullOrMissing(Schema.String),
  description: NullOrMissing(Schema.String),
  dispatcher: NullOrMissing(Schema.String),
  argument: NullOrMissing(Schema.String),
  locked: Schema.Boolean,
  release: Schema.Boolean,
  repeat: Schema.Boolean,
  long_press: Schema.Boolean,
  non_consuming: Schema.Boolean,
});

export interface HyprlandBind extends Schema.Schema.Type<typeof HyprlandBind> {}

export const HyprlandGlobalShortcut = Schema.Struct({
  name: Schema.String,
  description: Schema.String,
});

export interface HyprlandGlobalShortcut extends Schema.Schema.Type<
  typeof HyprlandGlobalShortcut
> {}

export const HyprlandWindow = Schema.Struct({
  fullscreen_mode: HyprlandFullscreenMode,
  pinned: Schema.Boolean,
  xwayland: Schema.Boolean,
  hidden: Schema.Boolean,
  group: Schema.Array(Schema.String),
  swallowing: NullOrMissing(Schema.String),
  tags: Schema.Array(Schema.String),
  focus_history: Schema.Finite,
  initial_app: NullOrMissing(Schema.String),
  xdg_tag: NullOrMissing(Schema.String),
  xdg_description: NullOrMissing(Schema.String),
  tearing_hint: Schema.Boolean,
  visible: Schema.Boolean,
  stable_id: Schema.String,
  initial_title: NullOrMissing(Schema.String),
});

export interface HyprlandWindow extends Schema.Schema.Type<
  typeof HyprlandWindow
> {}

export const HyprlandWorkspace = Schema.Struct({
  layout: NullOrMissing(Schema.String),
  persistent: Schema.Boolean,
  last_window: NullOrMissing(Schema.String),
});

export interface HyprlandWorkspace extends Schema.Schema.Type<
  typeof HyprlandWorkspace
> {}

export const HyprlandOption = Schema.Struct({
  name: Schema.String,
  type: HyprlandOptionType,
  bool: NullOrMissing(Schema.Boolean),
  int: NullOrMissing(Schema.Finite),
});

export interface HyprlandOption extends Schema.Schema.Type<
  typeof HyprlandOption
> {}

export const HyprlandData = Schema.Struct({
  version: HyprlandVersion,
  submap: NullOrMissing(Schema.String),
  screencasts: Schema.Array(HyprlandScreencast),
  config_errors: Schema.Array(Schema.String),
  config_notices: Schema.Array(Schema.String),
  group_lock: Schema.Boolean,
  displays: Schema.Record(Schema.String, HyprlandDisplay),
  keyboards: Schema.Array(HyprlandKeyboard),
  mice: Schema.Array(HyprlandMouse),
  tablets: Schema.Array(Schema.String),
  touch: Schema.Array(Schema.String),
  switches: Schema.Array(Schema.String),
  binds: Schema.Array(HyprlandBind),
  global_shortcuts: Schema.Array(HyprlandGlobalShortcut),
  windows: Schema.Record(Schema.String, HyprlandWindow),
  workspaces: Schema.Record(Schema.String, HyprlandWorkspace),
  options: Schema.Array(HyprlandOption),
});

export interface HyprlandData extends Schema.Schema.Type<typeof HyprlandData> {}

export const OmarchyMenu = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  aliases: Schema.Array(Schema.String),
});

export interface OmarchyMenu extends Schema.Schema.Type<typeof OmarchyMenu> {}

export const OmarchyPanel = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
});

export interface OmarchyPanel extends Schema.Schema.Type<typeof OmarchyPanel> {}

export const OmarchyArgument = Schema.Struct({
  name: Schema.String,
  type: Schema.String,
});

export interface OmarchyArgument extends Schema.Schema.Type<
  typeof OmarchyArgument
> {}

export const OmarchyFunction = Schema.Struct({
  name: Schema.String,
  arguments: Schema.Array(OmarchyArgument),
  returns: Schema.String,
});

export interface OmarchyFunction extends Schema.Schema.Type<
  typeof OmarchyFunction
> {}

export const OmarchyTarget = Schema.Struct({
  name: Schema.String,
  functions: Schema.Array(OmarchyFunction),
});

export interface OmarchyTarget extends Schema.Schema.Type<
  typeof OmarchyTarget
> {}

export const OmarchyData = Schema.Struct({
  menus: Schema.Array(OmarchyMenu),
  panels: Schema.Array(OmarchyPanel),
  targets: Schema.Array(OmarchyTarget),
});

export interface OmarchyData extends Schema.Schema.Type<typeof OmarchyData> {}

export const DesktopData = Schema.Struct({
  compositor: DesktopCompositor,
  focused_window: NullOrMissing(Schema.String),
  focused_workspace: NullOrMissing(Schema.String),
  focused_display: NullOrMissing(Schema.String),
  keyboard: DesktopKeyboard,
  windows: Schema.Array(DesktopWindow),
  workspaces: Schema.Array(DesktopWorkspace),
  hyprland: NullOrMissing(HyprlandData),
  omarchy: NullOrMissing(OmarchyData),
});

export interface DesktopData extends Schema.Schema.Type<typeof DesktopData> {}

export const DeviceInfo = Schema.Struct({
  manufacturer: NullOrMissing(Schema.String),
  model: NullOrMissing(Schema.String),
  version: NullOrMissing(Schema.String),
  board_vendor: NullOrMissing(Schema.String),
  board_name: NullOrMissing(Schema.String),
  bios_vendor: NullOrMissing(Schema.String),
  bios_version: NullOrMissing(Schema.String),
  chassis_type: NullOrMissing(Schema.String),
});

export interface DeviceInfo extends Schema.Schema.Type<typeof DeviceInfo> {}

export const DiagnosticsModule = Schema.Struct({
  name: ModuleName,
  has_data: Schema.Boolean,
  updated: NullOrMissing(Schema.String),
  failures: Schema.Finite,
  last_error: NullOrMissing(Schema.String),
  last_error_at: NullOrMissing(Schema.Finite),
});

export interface DiagnosticsModule extends Schema.Schema.Type<
  typeof DiagnosticsModule
> {}

export const DiagnosticsSettings = Schema.Struct({
  autostart: Schema.Boolean,
  system_tray: Schema.Boolean,
  hotkeys: Schema.Finite,
  commands: Schema.Finite,
  media_directories: Schema.Finite,
  allowed_secondary_mount_points: Schema.Finite,
  cameras_capture: Schema.Boolean,
  desktop_window_titles: Schema.Boolean,
  desktop_hyprland_code: Schema.Boolean,
});

export interface DiagnosticsSettings extends Schema.Schema.Type<
  typeof DiagnosticsSettings
> {}

export const DiagnosticsLogRecord = Schema.Struct({
  time: Schema.Finite,
  level: Schema.String,
  message: Schema.String,
  error: NullOrMissing(Schema.String),
  module: NullOrMissing(Schema.String),
  event: NullOrMissing(Schema.String),
});

export interface DiagnosticsLogRecord extends Schema.Schema.Type<
  typeof DiagnosticsLogRecord
> {}

export const Diagnostics = Schema.Struct({
  version: Schema.String,
  platform: Schema.String,
  architecture: Schema.String,
  started_at: Schema.Finite,
  log_level: Schema.String,
  modules: Schema.Array(DiagnosticsModule),
  settings: NullOrMissing(DiagnosticsSettings),
  recent_errors: Schema.Array(DiagnosticsLogRecord),
});

export interface Diagnostics extends Schema.Schema.Type<typeof Diagnostics> {}

export const DiscordDevice = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
});

export interface DiscordDevice extends Schema.Schema.Type<
  typeof DiscordDevice
> {}

export const DiscordAudio = Schema.Struct({
  volume: NullOrMissing(Schema.Finite),
  device_id: NullOrMissing(Schema.String),
  devices: Schema.Array(DiscordDevice),
});

export interface DiscordAudio extends Schema.Schema.Type<typeof DiscordAudio> {}

export const DiscordChannel = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  type: NullOrMissing(Schema.String),
  bitrate: NullOrMissing(Schema.Finite),
  user_limit: NullOrMissing(Schema.Finite),
});

export interface DiscordChannel extends Schema.Schema.Type<
  typeof DiscordChannel
> {}

export const DiscordServer = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  icon_url: NullOrMissing(Schema.String),
});

export interface DiscordServer extends Schema.Schema.Type<
  typeof DiscordServer
> {}

export const DiscordVoiceConnection = Schema.Struct({
  state: Schema.String,
  last_ping: NullOrMissing(Schema.Finite),
  average_ping: NullOrMissing(Schema.Finite),
});

export interface DiscordVoiceConnection extends Schema.Schema.Type<
  typeof DiscordVoiceConnection
> {}

export const DiscordUser = Schema.Struct({
  id: Schema.String,
  username: Schema.String,
  global_name: NullOrMissing(Schema.String),
  avatar_url: NullOrMissing(Schema.String),
});

export interface DiscordUser extends Schema.Schema.Type<typeof DiscordUser> {}

export const DiscordCallMember = Schema.Struct({
  user: DiscordUser,
  nick: NullOrMissing(Schema.String),
  server_mute: Schema.Boolean,
  server_deaf: Schema.Boolean,
  self_mute: Schema.Boolean,
  self_deaf: Schema.Boolean,
  suppress: Schema.Boolean,
  speaking: Schema.Boolean,
  local_mute: NullOrMissing(Schema.Boolean),
  volume: NullOrMissing(Schema.Finite),
});

export interface DiscordCallMember extends Schema.Schema.Type<
  typeof DiscordCallMember
> {}

export const DiscordCall = Schema.Struct({
  channel: DiscordChannel,
  server: NullOrMissing(DiscordServer),
  connection: NullOrMissing(DiscordVoiceConnection),
  me: NullOrMissing(DiscordCallMember),
  members: Schema.Array(DiscordCallMember),
});

export interface DiscordCall extends Schema.Schema.Type<typeof DiscordCall> {}

export const DiscordVoiceMode = Schema.Struct({
  type: NullOrMissing(Schema.String),
  auto_threshold: NullOrMissing(Schema.Boolean),
  threshold: NullOrMissing(Schema.Finite),
  delay: NullOrMissing(Schema.Finite),
});

export interface DiscordVoiceMode extends Schema.Schema.Type<
  typeof DiscordVoiceMode
> {}

export const DiscordVoiceProcessing = Schema.Struct({
  noise_suppression: NullOrMissing(Schema.Boolean),
  echo_cancellation: NullOrMissing(Schema.Boolean),
  automatic_gain_control: NullOrMissing(Schema.Boolean),
});

export interface DiscordVoiceProcessing extends Schema.Schema.Type<
  typeof DiscordVoiceProcessing
> {}

export const DiscordSound = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  server_id: NullOrMissing(Schema.String),
  emoji: NullOrMissing(Schema.String),
  emoji_url: NullOrMissing(Schema.String),
});

export interface DiscordSound extends Schema.Schema.Type<typeof DiscordSound> {}

export const DiscordNotification = Schema.Struct({
  message_id: NullOrMissing(Schema.String),
  channel_id: Schema.String,
  title: Schema.String,
  body: Schema.String,
  icon_url: NullOrMissing(Schema.String),
});

export interface DiscordNotification extends Schema.Schema.Type<
  typeof DiscordNotification
> {}

export const DiscordData = Schema.Struct({
  connected: Schema.Boolean,
  authenticated: Schema.Boolean,
  user: NullOrMissing(DiscordUser),
  call: NullOrMissing(DiscordCall),
  mute: NullOrMissing(Schema.Boolean),
  deaf: NullOrMissing(Schema.Boolean),
  input: NullOrMissing(DiscordAudio),
  output: NullOrMissing(DiscordAudio),
  mode: NullOrMissing(DiscordVoiceMode),
  processing: NullOrMissing(DiscordVoiceProcessing),
  qos: NullOrMissing(Schema.Boolean),
  silence_warning: NullOrMissing(Schema.Boolean),
  video: NullOrMissing(Schema.Boolean),
  screenshare: NullOrMissing(Schema.Boolean),
  sounds: NullOrMissing(Schema.Array(DiscordSound)),
  notification: NullOrMissing(DiscordNotification),
  error: Schema.optionalKey(Schema.NullOr(Schema.String)),
});

export interface DiscordData extends Schema.Schema.Type<typeof DiscordData> {}

export const DiskUsage = Schema.Struct({
  total: Schema.Finite,
  used: Schema.Finite,
  free: Schema.Finite,
  percent: Schema.Finite,
});

export interface DiskUsage extends Schema.Schema.Type<typeof DiskUsage> {}

export const DiskPartition = Schema.Struct({
  device: Schema.String,
  mount_point: Schema.String,
  filesystem_type: Schema.String,
  options: Schema.String,
  max_file_size: Schema.Finite,
  max_path_length: Schema.Finite,
  category: DiskMountCategory,
  usage: NullOrMissing(DiskUsage),
});

export interface DiskPartition extends Schema.Schema.Type<
  typeof DiskPartition
> {}

export const DiskIOCounters = Schema.Struct({
  read_count: Schema.Finite,
  write_count: Schema.Finite,
  read_bytes: Schema.Finite,
  write_bytes: Schema.Finite,
  read_time: Schema.Finite,
  write_time: Schema.Finite,
  read_bytes_rate: NullOrMissing(Schema.Finite),
  write_bytes_rate: NullOrMissing(Schema.Finite),
});

export interface DiskIOCounters extends Schema.Schema.Type<
  typeof DiskIOCounters
> {}

export const Disk = Schema.Struct({
  name: Schema.String,
  partitions: Schema.Array(DiskPartition),
  io_counters: NullOrMissing(DiskIOCounters),
  temperature: NullOrMissing(Schema.Finite),
});

export interface Disk extends Schema.Schema.Type<typeof Disk> {}

export const DiskMountInfo = Schema.Struct({
  device: Schema.String,
  mount_point: Schema.String,
  filesystem_type: Schema.String,
  category: DiskMountCategory,
  usage: NullOrMissing(DiskUsage),
});

export interface DiskMountInfo extends Schema.Schema.Type<
  typeof DiskMountInfo
> {}

export const DiskMountsSecondary = Schema.Struct({
  bind: Schema.Array(DiskMountInfo),
  squashfs: Schema.Array(DiskMountInfo),
});

export interface DiskMountsSecondary extends Schema.Schema.Type<
  typeof DiskMountsSecondary
> {}

export const DiskMountsResponse = Schema.Struct({
  primary: Schema.Array(DiskMountInfo),
  secondary: DiskMountsSecondary,
});

export interface DiskMountsResponse extends Schema.Schema.Type<
  typeof DiskMountsResponse
> {}

export const DisksData = Schema.Struct({
  devices: Schema.Array(Disk),
  io_counters: NullOrMissing(DiskIOCounters),
});

export interface DisksData extends Schema.Schema.Type<typeof DisksData> {}

export const Display = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  resolution_horizontal: Schema.Finite,
  resolution_vertical: Schema.Finite,
  x: NullOrMissing(Schema.Finite),
  y: NullOrMissing(Schema.Finite),
  width: NullOrMissing(Schema.Finite),
  height: NullOrMissing(Schema.Finite),
  is_primary: NullOrMissing(Schema.Boolean),
  pixel_clock: NullOrMissing(Schema.Finite),
  refresh_rate: NullOrMissing(Schema.Finite),
  brightness: NullOrMissing(Schema.Finite),
  power_state: NullOrMissing(DisplayPowerState),
});

export interface Display extends Schema.Schema.Type<typeof Display> {}

export const DisplaysData = Schema.Array(Display);

export type DisplaysData = typeof DisplaysData.Type;

export const Fan = Schema.Struct({
  key: Schema.String,
  name: Schema.String,
  label: Schema.String,
  speed_rpm: NullOrMissing(Schema.Finite),
  speed_min: NullOrMissing(Schema.Finite),
  speed_max: NullOrMissing(Schema.Finite),
});

export interface Fan extends Schema.Schema.Type<typeof Fan> {}

export const GPU = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  core_clock: NullOrMissing(Schema.Finite),
  core_load: NullOrMissing(Schema.Finite),
  decoder_load: NullOrMissing(Schema.Finite),
  encoder_load: NullOrMissing(Schema.Finite),
  fan_speed: NullOrMissing(Schema.Finite),
  fan_speed_percent: NullOrMissing(Schema.Finite),
  memory_clock: NullOrMissing(Schema.Finite),
  memory_load: NullOrMissing(Schema.Finite),
  memory_free: NullOrMissing(Schema.Finite),
  memory_used: NullOrMissing(Schema.Finite),
  memory_total: NullOrMissing(Schema.Finite),
  performance_state: NullOrMissing(Schema.String),
  power_limit: NullOrMissing(Schema.Finite),
  power_usage: NullOrMissing(Schema.Finite),
  temperature: NullOrMissing(Schema.Finite),
});

export interface GPU extends Schema.Schema.Type<typeof GPU> {}

export const HistorySample = Schema.Struct({
  time: Schema.Finite,
  value: Schema.Finite,
});

export interface HistorySample extends Schema.Schema.Type<
  typeof HistorySample
> {}

export const GPUHistory = Schema.Struct({
  id: Schema.String,
  core_load: Schema.Array(HistorySample),
  memory_load: Schema.Array(HistorySample),
  temperature: Schema.Array(HistorySample),
  power: Schema.Array(HistorySample),
});

export interface GPUHistory extends Schema.Schema.Type<typeof GPUHistory> {}

export const GPUsData = Schema.Array(GPU);

export type GPUsData = typeof GPUsData.Type;

export const HyprlandCursorPosition = Schema.Struct({
  x: Schema.Finite,
  y: Schema.Finite,
});

export interface HyprlandCursorPosition extends Schema.Schema.Type<
  typeof HyprlandCursorPosition
> {}

export const HyprlandEvent = Schema.Struct({
  data: Schema.String,
});

export interface HyprlandEvent extends Schema.Schema.Type<
  typeof HyprlandEvent
> {}

export const HyprlandLog = Schema.Struct({
  lines: Schema.Array(Schema.String),
});

export interface HyprlandLog extends Schema.Schema.Type<typeof HyprlandLog> {}

export const HyprlandOptionValue = Schema.Struct({
  name: Schema.String,
  type: HyprlandOptionType,
  set: Schema.Boolean,
  bool: NullOrMissing(Schema.Boolean),
  int: NullOrMissing(Schema.Finite),
  vec2: Schema.Array(Schema.Finite),
  float: NullOrMissing(Schema.Finite),
  string: NullOrMissing(Schema.String),
});

export interface HyprlandOptionValue extends Schema.Schema.Type<
  typeof HyprlandOptionValue
> {}

export const InputStatus = Schema.Struct({
  available: Schema.Boolean,
  backend: NullOrMissing(Schema.String),
  reason: NullOrMissing(Schema.String),
});

export interface InputStatus extends Schema.Schema.Type<typeof InputStatus> {}

export const MediaPlayer = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  status: Schema.String,
  title: Schema.String,
  artist: Schema.String,
  album_artist: NullOrMissing(Schema.String),
  album_title: NullOrMissing(Schema.String),
  duration: NullOrMissing(Schema.Finite),
  is_next_enabled: NullOrMissing(Schema.Boolean),
  is_pause_enabled: NullOrMissing(Schema.Boolean),
  is_play_enabled: NullOrMissing(Schema.Boolean),
  is_previous_enabled: NullOrMissing(Schema.Boolean),
  is_seek_enabled: NullOrMissing(Schema.Boolean),
  is_stop_enabled: NullOrMissing(Schema.Boolean),
  playback_rate: NullOrMissing(Schema.Finite),
  position: NullOrMissing(Schema.Finite),
  repeat: NullOrMissing(Schema.String),
  shuffle: NullOrMissing(Schema.Boolean),
  thumbnail: NullOrMissing(Schema.String),
  track_number: NullOrMissing(Schema.Finite),
  volume: NullOrMissing(Schema.Finite),
});

export interface MediaPlayer extends Schema.Schema.Type<typeof MediaPlayer> {}

export const MediaData = Schema.Struct({
  album_artist: NullOrMissing(Schema.String),
  album_title: NullOrMissing(Schema.String),
  artist: NullOrMissing(Schema.String),
  duration: NullOrMissing(Schema.Finite),
  is_fast_forward_enabled: NullOrMissing(Schema.Boolean),
  is_next_enabled: NullOrMissing(Schema.Boolean),
  is_pause_enabled: NullOrMissing(Schema.Boolean),
  is_play_enabled: NullOrMissing(Schema.Boolean),
  is_previous_enabled: NullOrMissing(Schema.Boolean),
  is_rewind_enabled: NullOrMissing(Schema.Boolean),
  is_seek_enabled: NullOrMissing(Schema.Boolean),
  is_stop_enabled: NullOrMissing(Schema.Boolean),
  playback_rate: NullOrMissing(Schema.Finite),
  player: NullOrMissing(Schema.String),
  players: Schema.Array(MediaPlayer),
  position: NullOrMissing(Schema.Finite),
  repeat: NullOrMissing(Schema.String),
  shuffle: NullOrMissing(Schema.Boolean),
  status: NullOrMissing(Schema.String),
  subtitle: NullOrMissing(Schema.String),
  thumbnail: NullOrMissing(Schema.String),
  title: NullOrMissing(Schema.String),
  track_number: NullOrMissing(Schema.Finite),
  type: NullOrMissing(Schema.String),
  updated_at: NullOrMissing(Schema.Finite),
  volume: NullOrMissing(Schema.Finite),
});

export interface MediaData extends Schema.Schema.Type<typeof MediaData> {}

export const MemorySwap = Schema.Struct({
  total: NullOrMissing(Schema.Finite),
  used: NullOrMissing(Schema.Finite),
  free: NullOrMissing(Schema.Finite),
  percent: NullOrMissing(Schema.Finite),
  sin: NullOrMissing(Schema.Finite),
  sout: NullOrMissing(Schema.Finite),
});

export interface MemorySwap extends Schema.Schema.Type<typeof MemorySwap> {}

export const MemoryVirtual = Schema.Struct({
  total: NullOrMissing(Schema.Finite),
  available: NullOrMissing(Schema.Finite),
  percent: NullOrMissing(Schema.Finite),
  used: NullOrMissing(Schema.Finite),
  free: NullOrMissing(Schema.Finite),
  active: NullOrMissing(Schema.Finite),
  inactive: NullOrMissing(Schema.Finite),
  buffers: NullOrMissing(Schema.Finite),
  cached: NullOrMissing(Schema.Finite),
  wired: NullOrMissing(Schema.Finite),
  shared: NullOrMissing(Schema.Finite),
});

export interface MemoryVirtual extends Schema.Schema.Type<
  typeof MemoryVirtual
> {}

export const MemoryData = Schema.Struct({
  swap: NullOrMissing(MemorySwap),
  virtual: NullOrMissing(MemoryVirtual),
});

export interface MemoryData extends Schema.Schema.Type<typeof MemoryData> {}

export const SeriesHistory = Schema.Struct({
  id: Schema.String,
  samples: Schema.Array(HistorySample),
});

export interface SeriesHistory extends Schema.Schema.Type<
  typeof SeriesHistory
> {}

export const MetricHistory = Schema.Struct({
  cpu: Schema.Array(HistorySample),
  cpu_temperature: Schema.Array(HistorySample),
  cpu_frequency: Schema.Array(HistorySample),
  cpu_power: Schema.Array(HistorySample),
  load_average: Schema.Array(HistorySample),
  memory: Schema.Array(HistorySample),
  swap: Schema.Array(HistorySample),
  battery: Schema.Array(HistorySample),
  system_power: Schema.Array(HistorySample),
  network_receive: Schema.Array(HistorySample),
  network_send: Schema.Array(HistorySample),
  disk_read: Schema.Array(HistorySample),
  disk_write: Schema.Array(HistorySample),
  disk_temperatures: Schema.Array(SeriesHistory),
  gpus: Schema.Array(GPUHistory),
  temperatures: Schema.Array(SeriesHistory),
  fans: Schema.Array(SeriesHistory),
});

export interface MetricHistory extends Schema.Schema.Type<
  typeof MetricHistory
> {}

export const Module = Schema.Struct({
  module: ModuleName,
  data: Schema.Unknown,
  updated: Schema.String,
});

export interface Module extends Schema.Schema.Type<typeof Module> {}

export const NetworkAddress = Schema.Struct({
  address: NullOrMissing(Schema.String),
  family: NullOrMissing(Schema.String),
  netmask: NullOrMissing(Schema.String),
  broadcast: NullOrMissing(Schema.String),
  ptp: NullOrMissing(Schema.String),
});

export interface NetworkAddress extends Schema.Schema.Type<
  typeof NetworkAddress
> {}

export const NetworkStats = Schema.Struct({
  isup: NullOrMissing(Schema.Boolean),
  duplex: NullOrMissing(Schema.String),
  speed: NullOrMissing(Schema.Finite),
  mtu: NullOrMissing(Schema.Finite),
  flags: Schema.Array(Schema.String),
});

export interface NetworkStats extends Schema.Schema.Type<typeof NetworkStats> {}

export const NetworkIO = Schema.Struct({
  bytes_sent: NullOrMissing(Schema.Finite),
  bytes_recv: NullOrMissing(Schema.Finite),
  packets_sent: NullOrMissing(Schema.Finite),
  packets_recv: NullOrMissing(Schema.Finite),
  errin: NullOrMissing(Schema.Finite),
  errout: NullOrMissing(Schema.Finite),
  dropin: NullOrMissing(Schema.Finite),
  dropout: NullOrMissing(Schema.Finite),
  bytes_sent_rate: NullOrMissing(Schema.Finite),
  bytes_recv_rate: NullOrMissing(Schema.Finite),
});

export interface NetworkIO extends Schema.Schema.Type<typeof NetworkIO> {}

export const NetworkWifi = Schema.Struct({
  ssid: NullOrMissing(Schema.String),
  signal: NullOrMissing(Schema.Finite),
  signal_percent: NullOrMissing(Schema.Finite),
  link_rate: NullOrMissing(Schema.Finite),
});

export interface NetworkWifi extends Schema.Schema.Type<typeof NetworkWifi> {}

export const Network = Schema.Struct({
  name: NullOrMissing(Schema.String),
  addresses: Schema.Array(NetworkAddress),
  stats: NullOrMissing(NetworkStats),
  io: NullOrMissing(NetworkIO),
  wifi: NullOrMissing(NetworkWifi),
});

export interface Network extends Schema.Schema.Type<typeof Network> {}

export const NetworkConnection = Schema.Struct({
  fd: NullOrMissing(Schema.Finite),
  family: NullOrMissing(Schema.Finite),
  type: NullOrMissing(Schema.Finite),
  laddr: NullOrMissing(Schema.String),
  raddr: NullOrMissing(Schema.String),
  status: NullOrMissing(Schema.String),
  pid: NullOrMissing(Schema.Finite),
});

export interface NetworkConnection extends Schema.Schema.Type<
  typeof NetworkConnection
> {}

export const NetworksData = Schema.Struct({
  connections: Schema.Array(NetworkConnection),
  io: NullOrMissing(NetworkIO),
  networks: Schema.Array(Network),
});

export interface NetworksData extends Schema.Schema.Type<typeof NetworksData> {}

export const PowerStateEvent = Schema.Struct({
  state: PowerState,
});

export interface PowerStateEvent extends Schema.Schema.Type<
  typeof PowerStateEvent
> {}

export const Process = Schema.Struct({
  id: Schema.Finite,
  parent: NullOrMissing(Schema.Finite),
  name: NullOrMissing(Schema.String),
  cpu_usage: NullOrMissing(Schema.Finite),
  created: NullOrMissing(Schema.Finite),
  memory_usage: NullOrMissing(Schema.Finite),
  path: NullOrMissing(Schema.String),
  status: NullOrMissing(Schema.String),
  username: NullOrMissing(Schema.String),
  working_directory: NullOrMissing(Schema.String),
});

export interface Process extends Schema.Schema.Type<typeof Process> {}

export const ProcessesData = Schema.Array(Process);

export type ProcessesData = typeof ProcessesData.Type;

export const Temperature = Schema.Struct({
  key: Schema.String,
  temperature: Schema.Finite,
  high: Schema.Finite,
  critical: Schema.Finite,
});

export interface Temperature extends Schema.Schema.Type<typeof Temperature> {}

export const SensorsWindowsSensor = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  type: Schema.String,
  value: Schema.Unknown,
});

export interface SensorsWindowsSensor extends Schema.Schema.Type<
  typeof SensorsWindowsSensor
> {}

export interface SensorsWindowsHardware {
  readonly id: string;
  readonly name: string;
  readonly type: string;
  readonly subhardware: ReadonlyArray<SensorsWindowsHardware>;
  readonly sensors: ReadonlyArray<SensorsWindowsSensor>;
}

export const SensorsWindowsHardware: Schema.Codec<SensorsWindowsHardware> =
  Schema.Struct({
    id: Schema.String,
    name: Schema.String,
    type: Schema.String,
    subhardware: Schema.Array(
      Schema.suspend(
        (): Schema.Codec<SensorsWindowsHardware> => SensorsWindowsHardware,
      ),
    ),
    sensors: Schema.Array(SensorsWindowsSensor),
  });

export const SensorsNVIDIAChipset = Schema.Struct({
  id: Schema.Finite,
  name: Schema.String,
  flags: Schema.String,
  vendor_id: Schema.Finite,
  vendor_name: Schema.String,
});

export interface SensorsNVIDIAChipset extends Schema.Schema.Type<
  typeof SensorsNVIDIAChipset
> {}

export const SensorsNVIDIADisplay = Schema.Struct({
  id: Schema.Finite,
  name: Schema.String,
  active: Schema.Boolean,
  available: Schema.Boolean,
  connected: Schema.Boolean,
  dynamic: Schema.Boolean,
  aspect_horizontal: Schema.Finite,
  aspect_vertical: Schema.Finite,
  brightness_current: Schema.Finite,
  brightness_default: Schema.Finite,
  brightness_max: Schema.Finite,
  brightness_min: Schema.Finite,
  color_depth: Schema.String,
  connection_type: Schema.String,
  pixel_clock: Schema.Finite,
  refresh_rate: Schema.Finite,
  resolution_horizontal: Schema.Finite,
  resolution_vertical: Schema.Finite,
});

export interface SensorsNVIDIADisplay extends Schema.Schema.Type<
  typeof SensorsNVIDIADisplay
> {}

export const SensorsNVIDIADriver = Schema.Struct({
  branch_version: Schema.String,
  interface_version: Schema.String,
  version: Schema.Finite,
});

export interface SensorsNVIDIADriver extends Schema.Schema.Type<
  typeof SensorsNVIDIADriver
> {}

export const SensorsNVIDIAGPU = Schema.Struct({
  id: Schema.Finite,
  name: Schema.String,
  bios_oem_revision: NullOrMissing(Schema.Finite),
  bios_revision: NullOrMissing(Schema.Finite),
  bios_version: NullOrMissing(Schema.String),
  current_fan_speed_level: NullOrMissing(Schema.Finite),
  current_fan_speed_rpm: NullOrMissing(Schema.Finite),
  driver_model: NullOrMissing(Schema.Finite),
  memory_available: NullOrMissing(Schema.Finite),
  memory_capacity: NullOrMissing(Schema.Finite),
  memory_maker: NullOrMissing(Schema.String),
  serial: NullOrMissing(Schema.String),
  system_type: NullOrMissing(Schema.String),
  type: NullOrMissing(Schema.String),
});

export interface SensorsNVIDIAGPU extends Schema.Schema.Type<
  typeof SensorsNVIDIAGPU
> {}

export const SensorsNVIDIA = Schema.Struct({
  chipset: NullOrMissing(SensorsNVIDIAChipset),
  displays: Schema.Array(SensorsNVIDIADisplay),
  driver: NullOrMissing(SensorsNVIDIADriver),
  gpus: Schema.Array(SensorsNVIDIAGPU),
});

export interface SensorsNVIDIA extends Schema.Schema.Type<
  typeof SensorsNVIDIA
> {}

export const SensorsWindows = Schema.Struct({
  hardware: Schema.Array(SensorsWindowsHardware),
  nvidia: NullOrMissing(SensorsNVIDIA),
});

export interface SensorsWindows extends Schema.Schema.Type<
  typeof SensorsWindows
> {}

export const SensorsData = Schema.Struct({
  fans: Schema.Array(Fan),
  temperatures: Schema.Array(Temperature),
  windows_sensors: NullOrMissing(SensorsWindows),
});

export interface SensorsData extends Schema.Schema.Type<typeof SensorsData> {}

export const ServiceAction = Schema.Struct({
  id: Schema.String,
  label: Schema.String,
  confirm: NullOrMissing(Schema.String),
  disabled: NullOrMissing(Schema.String),
});

export interface ServiceAction extends Schema.Schema.Type<
  typeof ServiceAction
> {}

export const ServiceActionResult = Schema.Struct({
  provider: Schema.String,
  item: Schema.String,
  action: Schema.String,
  ok: Schema.Boolean,
  summary: Schema.String,
  output: Schema.String,
});

export interface ServiceActionResult extends Schema.Schema.Type<
  typeof ServiceActionResult
> {}

export const ServiceBusy = Schema.Struct({
  provider: Schema.String,
  item: Schema.String,
  label: Schema.String,
  since: NullOrMissing(Schema.Finite),
});

export interface ServiceBusy extends Schema.Schema.Type<typeof ServiceBusy> {}

export const ServiceError = Schema.Struct({
  provider: Schema.String,
  source: Schema.String,
  message: Schema.String,
});

export interface ServiceError extends Schema.Schema.Type<typeof ServiceError> {}

export const ServiceStat = Schema.Struct({
  id: Schema.String,
  label: Schema.String,
  value: Schema.Unknown,
  unit: NullOrMissing(Schema.String),
  kind: NullOrMissing(ServiceStatKind),
});

export interface ServiceStat extends Schema.Schema.Type<typeof ServiceStat> {}

export const ServiceListItem = Schema.Struct({
  label: Schema.String,
  value: Schema.String,
});

export interface ServiceListItem extends Schema.Schema.Type<
  typeof ServiceListItem
> {}

export const ServiceList = Schema.Struct({
  id: Schema.String,
  label: Schema.String,
  items: Schema.Array(ServiceListItem),
});

export interface ServiceList extends Schema.Schema.Type<typeof ServiceList> {}

export const ServiceItem = Schema.Struct({
  provider: Schema.String,
  id: Schema.String,
  label: Schema.String,
  kind: Schema.String,
  health: ServiceHealth,
  summary: NullOrMissing(Schema.String),
  busy: Schema.Boolean,
  last_run: NullOrMissing(Schema.Finite),
  last_success: NullOrMissing(Schema.Finite),
  next_run: NullOrMissing(Schema.Finite),
  progress: NullOrMissing(Schema.Finite),
  stats: Schema.Array(ServiceStat),
  notes: Schema.Array(Schema.String),
  lists: Schema.Array(ServiceList),
  actions: Schema.Array(ServiceAction),
});

export interface ServiceItem extends Schema.Schema.Type<typeof ServiceItem> {}

export const ServiceProvider = Schema.Struct({
  id: Schema.String,
  updated: NullOrMissing(Schema.Finite),
  error: NullOrMissing(Schema.String),
});

export interface ServiceProvider extends Schema.Schema.Type<
  typeof ServiceProvider
> {}

export const ServicesData = Schema.Struct({
  providers: Schema.Array(ServiceProvider),
  items: Schema.Array(ServiceItem),
  busy: Schema.Array(ServiceBusy),
  errors: Schema.Array(ServiceError),
});

export interface ServicesData extends Schema.Schema.Type<typeof ServicesData> {}

export const SystemUser = Schema.Struct({
  name: Schema.String,
  active: Schema.Boolean,
  terminal: Schema.String,
  host: Schema.String,
  started: Schema.Finite,
  pid: Schema.Finite,
});

export interface SystemUser extends Schema.Schema.Type<typeof SystemUser> {}

export const SystemPackageUpdate = Schema.Struct({
  name: Schema.String,
  version: Schema.String,
  current_version: NullOrMissing(Schema.String),
});

export interface SystemPackageUpdate extends Schema.Schema.Type<
  typeof SystemPackageUpdate
> {}

export const SystemFailedUnit = Schema.Struct({
  name: Schema.String,
  description: Schema.String,
  scope: Schema.String,
  load_state: Schema.String,
  result: NullOrMissing(Schema.String),
  since: NullOrMissing(Schema.Finite),
});

export interface SystemFailedUnit extends Schema.Schema.Type<
  typeof SystemFailedUnit
> {}

export const SystemData = Schema.Struct({
  boot_time: Schema.Finite,
  fqdn: Schema.String,
  hostname: Schema.String,
  kernel_version: Schema.String,
  ip_address_4: Schema.String,
  mac_address: Schema.String,
  platform_version: Schema.String,
  platform: Schema.String,
  power_usage: NullOrMissing(Schema.Finite),
  uptime: Schema.Finite,
  users: Schema.Array(SystemUser),
  uuid: Schema.String,
  version: Schema.String,
  camera_usage: Schema.Array(Schema.String),
  microphone_usage: Schema.Array(Schema.String),
  ip_address_6: Schema.String,
  pending_reboot: NullOrMissing(Schema.Boolean),
  package_updates: NullOrMissing(Schema.Finite),
  package_update_list: NullOrMissing(Schema.Array(SystemPackageUpdate)),
  run_mode: RunMode,
  version_latest_url: NullOrMissing(Schema.String),
  version_latest: NullOrMissing(Schema.String),
  version_newer_available: NullOrMissing(Schema.Boolean),
  device_info: NullOrMissing(DeviceInfo),
  failed_units: NullOrMissing(Schema.Array(SystemFailedUnit)),
  idle_time: NullOrMissing(Schema.Finite),
  locked: NullOrMissing(Schema.Boolean),
  power_profile: NullOrMissing(Schema.String),
  power_profiles: Schema.Array(Schema.String),
  keep_awake: NullOrMissing(Schema.Boolean),
  keep_awake_until: NullOrMissing(Schema.Finite),
});

export interface SystemData extends Schema.Schema.Type<typeof SystemData> {}

export interface ModuleData {
  readonly audio: AudioData;
  readonly battery: BatteryData;
  readonly bluetooth: BluetoothData;
  readonly cameras: CamerasData;
  readonly cpu: CPUData;
  readonly desktop: DesktopData;
  readonly discord: DiscordData;
  readonly disks: DisksData;
  readonly displays: DisplaysData;
  readonly gpus: GPUsData;
  readonly media: MediaData;
  readonly memory: MemoryData;
  readonly networks: NetworksData;
  readonly processes: ProcessesData;
  readonly sensors: SensorsData;
  readonly services: ServicesData;
  readonly system: SystemData;
}

export type ModuleDataSchemas = {
  readonly [K in keyof ModuleData]: Schema.Decoder<ModuleData[K]>;
};

export const ModuleDataSchemas: ModuleDataSchemas = {
  audio: AudioData,
  battery: BatteryData,
  bluetooth: BluetoothData,
  cameras: CamerasData,
  cpu: CPUData,
  desktop: DesktopData,
  discord: DiscordData,
  disks: DisksData,
  displays: DisplaysData,
  gpus: GPUsData,
  media: MediaData,
  memory: MemoryData,
  networks: NetworksData,
  processes: ProcessesData,
  sensors: SensorsData,
  services: ServicesData,
  system: SystemData,
};

export const ModulesData = Schema.Struct({
  audio: Schema.optionalKey(AudioData),
  battery: Schema.optionalKey(BatteryData),
  bluetooth: Schema.optionalKey(BluetoothData),
  cameras: Schema.optionalKey(CamerasData),
  cpu: Schema.optionalKey(CPUData),
  desktop: Schema.optionalKey(DesktopData),
  discord: Schema.optionalKey(DiscordData),
  disks: Schema.optionalKey(DisksData),
  displays: Schema.optionalKey(DisplaysData),
  gpus: Schema.optionalKey(GPUsData),
  media: Schema.optionalKey(MediaData),
  memory: Schema.optionalKey(MemoryData),
  networks: Schema.optionalKey(NetworksData),
  processes: Schema.optionalKey(ProcessesData),
  sensors: Schema.optionalKey(SensorsData),
  services: Schema.optionalKey(ServicesData),
  system: Schema.optionalKey(SystemData),
});

export interface ModulesData extends Schema.Schema.Type<typeof ModulesData> {}

export const ModuleDataUpdate = Schema.Union([
  Schema.Struct({ module: Schema.Literal("audio"), data: AudioData }),
  Schema.Struct({ module: Schema.Literal("battery"), data: BatteryData }),
  Schema.Struct({ module: Schema.Literal("bluetooth"), data: BluetoothData }),
  Schema.Struct({ module: Schema.Literal("cameras"), data: CamerasData }),
  Schema.Struct({ module: Schema.Literal("cpu"), data: CPUData }),
  Schema.Struct({ module: Schema.Literal("desktop"), data: DesktopData }),
  Schema.Struct({ module: Schema.Literal("discord"), data: DiscordData }),
  Schema.Struct({ module: Schema.Literal("disks"), data: DisksData }),
  Schema.Struct({ module: Schema.Literal("displays"), data: DisplaysData }),
  Schema.Struct({ module: Schema.Literal("gpus"), data: GPUsData }),
  Schema.Struct({ module: Schema.Literal("media"), data: MediaData }),
  Schema.Struct({ module: Schema.Literal("memory"), data: MemoryData }),
  Schema.Struct({ module: Schema.Literal("networks"), data: NetworksData }),
  Schema.Struct({ module: Schema.Literal("processes"), data: ProcessesData }),
  Schema.Struct({ module: Schema.Literal("sensors"), data: SensorsData }),
  Schema.Struct({ module: Schema.Literal("services"), data: ServicesData }),
  Schema.Struct({ module: Schema.Literal("system"), data: SystemData }),
]);

export type ModuleDataUpdate = typeof ModuleDataUpdate.Type;
