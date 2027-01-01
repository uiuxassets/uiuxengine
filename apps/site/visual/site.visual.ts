import { beforeAll, describe, expect, inject, it } from "vitest";
import { commands, page } from "vitest/browser";

declare module "vitest/browser" {
  interface BrowserCommands {
    reduceMotion(): Promise<void>;
    siteReady(name: string): Promise<void>;
  }
}

/** The shell in both layouts (ADR 0069), on a workbench page, and the token editor. */
const views = [
  { name: "workbench-docked", path: "/components/button/", width: 1440, height: 900 },
  { name: "workbench-docked-small", path: "/components/button/", width: 1000, height: 800 },
  { name: "workbench-column", path: "/components/button/", width: 600, height: 900 },
  { name: "tokens-docked", path: "/tokens/", width: 1440, height: 900 },
];

describe.skipIf(inject("platform") !== "linux")("how the site looks", () => {
  beforeAll(() => commands.reduceMotion());

  it.each(views)("$name", async ({ name, path, width, height }) => {
    await page.viewport(width, height);
    document.body.style.margin = "0";
    const frame = document.createElement("iframe");
    frame.title = name;
    frame.name = name;
    frame.src = `${inject("site")}${path}`;
    frame.style.cssText = `display: block; border: 0; width: ${width}px; height: ${height}px`;
    document.body.replaceChildren(frame);
    await commands.siteReady(name);
    await expect.element(page.elementLocator(frame)).toMatchScreenshot(name, {
      screenshotOptions: { animations: "disabled", caret: "hide" },
    });
  });
});
