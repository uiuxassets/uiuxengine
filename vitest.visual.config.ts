import react from "@vitejs/plugin-react";
import { playwright } from "@vitest/browser-playwright";
import { defaultClientConditions, defaultServerConditions } from "vite";
import { defineConfig } from "vitest/config";
import type { BrowserCommand } from "vitest/node";

/**
 * Visual regression (ADR 0046): Chromium on Linux only, where the references are made. A run never
 * writes a reference; `pnpm test:visual --update` does, in the Screenshots workflow.
 */

const source = "@uiuxengine/source";

const reduceMotion: BrowserCommand<[]> = async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
};

/**
 * Waits until the site's page in the frame of that name has hydrated and loaded its fonts, and
 * writes 0.0.0 over the Engine version in the title bar and the status bar, which every release
 * changes. Then it sets the root attributes of the view's settings, and opens what it `shows`: a
 * search's results, the pages under the + button, or the menu of one column. Views share URLs, and
 * the previous view's frame may not be detached yet, so the frame is found by its name.
 */
const siteReady: BrowserCommand<
  [name: string, settings: readonly string[], shows: string | undefined]
> = async ({ page }, name, settings, shows) => {
  const frame = await waitFor(() =>
    page
      .frames()
      .find(
        (candidate) =>
          candidate.name() === name && !candidate.isDetached() && candidate.url() !== "about:blank",
      ),
  );
  await frame.waitForFunction(() => document.documentElement.dataset.hydrated === "true");
  await frame.evaluate(async (settings) => {
    const root = document.documentElement;
    if (settings.includes("labels")) root.setAttribute("data-section-labels", "");
    if (settings.includes("dark")) root.dataset.uiuxColorMode = "dark";
    await document.fonts.ready;
    let blanked = 0;
    for (const bar of document.querySelectorAll(".title-bar, .status-version")) {
      const texts = document.createTreeWalker(bar, NodeFilter.SHOW_TEXT);
      while (texts.nextNode()) {
        const text = texts.currentNode as Text;
        const blank = text.data.replace(/\d+\.\d+\.\d+/, "0.0.0");
        if (blank === text.data) continue;
        text.data = blank;
        blanked++;
      }
    }
    if (blanked < 2) throw new Error("The title bar or the status bar doesn't show the version.");
  }, settings);
  if (shows === "results") {
    await frame.locator("#sidebar input[type='search']").fill("button");
    await frame.getByRole("option").first().waitFor();
  } else if (shows === "pages") {
    await frame.getByRole("button", { name: "Open a page" }).click();
    await frame.getByRole("option").first().waitFor();
  } else if (shows === "menu") {
    await frame.getByRole("button", { name: "Menu", exact: true }).click();
  }
};

async function waitFor<T>(find: () => T | undefined): Promise<T> {
  for (let attempt = 0; attempt < 100; attempt++) {
    const found = find();
    if (found) return found;
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  throw new Error("Timed out waiting for the site's frame");
}

const browser = (viewport: { width: number; height: number }) => ({
  enabled: true,
  headless: true,
  provider: playwright(),
  instances: [{ browser: "chromium" as const }],
  viewport,
  screenshotFailures: false,
  commands: { reduceMotion, siteReady },
  expect: {
    toMatchScreenshot: {
      comparatorName: "pixelmatch" as const,
      comparatorOptions: { threshold: 0.1, allowedMismatchedPixelRatio: 0 },
    },
  },
});

export default defineConfig({
  test: {
    update: "none",
    projects: [
      {
        plugins: [react()],
        resolve: { conditions: [source, ...defaultClientConditions] },
        test: {
          name: "components",
          root: "packages/react",
          include: ["visual/**/*.visual.tsx"],
          provide: { platform: process.platform },
          // Taller than every component's grid: a screenshot leaves what is below the viewport blank.
          browser: browser({ width: 1280, height: 3000 }),
        },
      },
      {
        resolve: { conditions: [source, ...defaultClientConditions] },
        ssr: { resolve: { conditions: [source, ...defaultServerConditions] } },
        test: {
          name: "site",
          root: "apps/site",
          include: ["visual/**/*.visual.ts"],
          globalSetup: ["visual/serve.ts"],
          provide: { platform: process.platform },
          testTimeout: 30_000,
          browser: browser({ width: 1440, height: 900 }),
        },
      },
    ],
  },
});
