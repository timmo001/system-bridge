import type { ModuleData } from "./types";

type Control = ModuleData<"cameras">["cameras"][number]["controls"][number];

const control = (
  id: string,
  name: string,
  group: string,
  value: number,
  overrides: Partial<Control> = {},
): Control => ({
  id,
  name,
  group,
  type: "integer",
  value,
  minimum: 0,
  maximum: 255,
  step: 1,
  default: value,
  options: [],
  inactive: false,
  read_only: false,
  ...overrides,
});

const toggle = { type: "boolean", maximum: 1 } as const;

const size = (width: number, height: number) => ({ width, height });

const mjpeg = { format: "MJPG", name: "Motion-JPEG" };
const yuyv = { format: "YUYV", name: "YUYV 4:2:2" };

export const cameras: ModuleData<"cameras"> = {
  cameras: [
    {
      id: "camera-0",
      name: "Example Laptop Camera",
      device: "/dev/video0",
      driver: "uvcvideo",
      format: { ...mjpeg, ...size(1280, 720) },
      formats: [
        { ...mjpeg, ...size(1920, 1080) },
        { ...yuyv, ...size(640, 480) },
      ],
      sizes: [size(1920, 1080), size(1280, 720), size(640, 480)],
      controls: [
        control("brightness", "Brightness", "User Controls", 128),
        control("contrast", "Contrast", "User Controls", 40, { default: 32 }),
        control("saturation", "Saturation", "User Controls", 64),
        control(
          "white_balance_automatic",
          "White balance, automatic",
          "User Controls",
          1,
          toggle,
        ),
        control(
          "white_balance_temperature",
          "White balance temperature",
          "User Controls",
          4600,
          { minimum: 2800, maximum: 6500, inactive: true },
        ),
        control(
          "power_line_frequency",
          "Power line frequency",
          "User Controls",
          1,
          {
            type: "menu",
            maximum: 2,
            options: [
              { value: 0, name: "Disabled" },
              { value: 1, name: "50 Hz" },
              { value: 2, name: "60 Hz" },
            ],
          },
        ),
        control("auto_exposure", "Auto exposure", "Camera Controls", 3, {
          type: "menu",
          maximum: 3,
          options: [
            { value: 1, name: "Manual" },
            { value: 3, name: "Aperture priority" },
          ],
        }),
        control("privacy", "Privacy shutter", "Camera Controls", 0, {
          ...toggle,
          read_only: true,
        }),
      ],
    },
    {
      id: "camera-2",
      name: "Example Document Camera",
      device: "/dev/video2",
      driver: "uvcvideo",
      format: { ...yuyv, ...size(1280, 720) },
      formats: [{ ...yuyv, ...size(1280, 720) }],
      sizes: [size(1280, 720), size(640, 480)],
      controls: [
        control("brightness", "Brightness", "User Controls", 140, {
          default: 128,
        }),
        control("sharpness", "Sharpness", "User Controls", 3, { maximum: 7 }),
        control("zoom_absolute", "Zoom", "Camera Controls", 120, {
          minimum: 100,
          maximum: 400,
          default: 100,
        }),
        control(
          "focus_automatic_continuous",
          "Focus, automatic continuous",
          "Camera Controls",
          1,
          toggle,
        ),
      ],
    },
  ],
};
