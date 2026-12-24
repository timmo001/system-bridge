import type {
  ClipboardText,
  InputStatus,
} from "@timmo001/effect-system-bridge";

import type { Plain } from "./offsets";

export const inputStatus: Plain<InputStatus> = {
  available: true,
  backend: "ydotool",
  reason: null,
};

export const clipboard: Plain<ClipboardText> = {
  text: "https://workstation.example.test:9170",
};
