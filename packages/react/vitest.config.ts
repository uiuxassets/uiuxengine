import react from "@vitejs/plugin-react";
import { playwright } from "@vitest/browser-playwright";
import { defaultClientConditions } from "vite";
import { defineProject } from "vitest/config";
import type { BrowserCommand } from "vitest/node";

/** Emulates media features a page can't set itself, such as forced colors. */
const emulateMedia: BrowserCommand<
  [media: { forcedColors?: "active" | null; reducedMotion?: "reduce" | null }]
> = async ({ page }, media) => {
  await page.emulateMedia(media);
};

export default defineProject({
  plugins: [react()],
  resolve: { conditions: ["@uiuxengine/source", ...defaultClientConditions] },
  test: {
    name: "react",
    include: ["src/**/*.test.tsx"],
    browser: {
      enabled: true,
      headless: true,
      provider: playwright(),
      instances: [{ browser: "chromium" }, { browser: "firefox" }, { browser: "webkit" }],
      commands: { emulateMedia },
    },
  },
});
