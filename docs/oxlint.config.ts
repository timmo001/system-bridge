import recommended from "@timmo001/oxlint-rules/configs/recommended";
import { defineConfig } from "oxlint";

export default defineConfig({
  extends: [recommended],
  ignorePatterns: [
    ".blume/**",
    ".blume-verify/**",
    "dist/**",
    "node_modules/**",
    "oxlint.config.ts",
  ],
  options: {
    typeAware: true,
    typeCheck: true,
    maxWarnings: 0,
  },
});
