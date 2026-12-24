import type { ModuleData } from "./types";

export const cameras: ModuleData<"cameras"> = {
  cameras: [
    {
      id: "camera-0",
      name: "Example Webcam",
      device: "/dev/video0",
      driver: "uvcvideo",
      format: { format: "MJPG", name: "Motion-JPEG", width: 1280, height: 720 },
      formats: [
        { format: "MJPG", name: "Motion-JPEG", width: 1280, height: 720 },
      ],
      sizes: [{ width: 1280, height: 720 }],
      controls: [
        {
          id: "brightness",
          name: "Brightness",
          group: "User Controls",
          type: "integer",
          value: 128,
          minimum: 0,
          maximum: 255,
          step: 1,
          default: 128,
          options: [],
          inactive: false,
          read_only: false,
        },
      ],
    },
  ],
};
