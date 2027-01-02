import react from "@vitejs/plugin-react";
import { playwright } from "@vitest/browser-playwright";
import { defaultClientConditions } from "vite";
import { defineProject } from "vitest/config";
import type { BrowserCommand } from "vitest/node";

/** Emulates media features a page can't set itself, such as forced colors. */
const emulateMedia: BrowserCommand<
  [
    media: {
      contrast?: "more" | null;
      forcedColors?: "active" | null;
      reducedMotion?: "reduce" | null;
    },
  ]
> = async ({ page }, media) => {
  await page.emulateMedia(media);
};

type Offset = { x: number; y: number };

/**
 * Moves the mouse onto the element a selector finds in the test's frame, once it's stable, and
 * returns its center in page coordinates.
 */
async function centerOf(context: Parameters<BrowserCommand<[]>>[0], selector: string) {
  const element = context.iframe.locator(selector);
  await element.hover();
  const box = await element.boundingBox();
  if (!box) throw new Error(`${selector} isn't shown.`);
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

/**
 * Presses the mouse on an element's center and moves it through offsets from there, as a person
 * drags. `release: false` keeps the button down, for a test that acts during the drag.
 */
const mouseDrag: BrowserCommand<[selector: string, path: Offset[], release?: boolean]> = async (
  context,
  selector,
  path,
  release = true,
) => {
  const { page } = context;
  const center = await centerOf(context, selector);
  await page.mouse.move(center.x, center.y);
  await page.mouse.down();
  for (const offset of path) {
    await page.mouse.move(center.x + offset.x, center.y + offset.y, { steps: 4 });
  }
  if (release) await page.mouse.up();
};

const mouseUp: BrowserCommand<[]> = async ({ page }) => {
  await page.mouse.up();
};

/** Drags a finger from an element's center through offsets, where Chromium can emulate touch. */
const touchDrag: BrowserCommand<[selector: string, path: Offset[]]> = async (
  context,
  selector,
  path,
) => {
  const { page } = context;
  const center = await centerOf(context, selector);
  const session = await page.context().newCDPSession(page);
  const touch = (type: string, points: Offset[]) =>
    session.send("Input.dispatchTouchEvent", {
      type,
      touchPoints: points.map(({ x, y }) => ({ x, y })),
    });
  await touch("touchStart", [center]);
  for (const offset of path)
    await touch("touchMove", [{ x: center.x + offset.x, y: center.y + offset.y }]);
  await touch("touchEnd", []);
  await session.detach();
};

export default defineProject({
  plugins: [react()],
  resolve: { conditions: ["@uiuxengine/source", ...defaultClientConditions] },
  // Found only while tests run, they would be bundled then, which reloads every test page.
  optimizeDeps: { include: ["react-dom/client", "react-dom/server"] },
  test: {
    name: "react",
    include: ["src/**/*.test.tsx"],
    browser: {
      enabled: true,
      headless: true,
      provider: playwright(),
      instances: [{ browser: "chromium" }, { browser: "firefox" }, { browser: "webkit" }],
      commands: { emulateMedia, mouseDrag, mouseUp, touchDrag },
    },
  },
});
