import { beforeAll, describe, expect, inject, it } from "vitest";
import { commands, page } from "vitest/browser";

type Setting = "labels" | "dark";
type Shows = "results" | "pages" | "menu";

declare module "vitest/browser" {
  interface BrowserCommands {
    reduceMotion(): Promise<void>;
    siteReady(name: string, settings: readonly Setting[], shows: Shows | undefined): Promise<void>;
  }
}

interface View {
  name: string;
  path: string;
  width: number;
  height: number;
  settings?: readonly Setting[];
  shows?: Shows;
}

const docked = { path: "/components/button/", width: 1440, height: 900 };
const phone = { path: "/components/button/", width: 390, height: 800, shows: "menu" } as const;

/**
 * The shell in both layouts (ADR 0069), on a workbench page, and the token editor. Then the
 * sidebar's sections with their names, a search's results and the pages under the + button.
 */
const views: readonly View[] = [
  { name: "workbench-docked", ...docked },
  { name: "workbench-docked-small", ...docked, width: 1000, height: 800 },
  { name: "workbench-column", ...docked, width: 600 },
  { name: "tokens-docked", ...docked, path: "/tokens/" },
  { name: "labels-light", ...docked, settings: ["labels"] },
  { name: "labels-dark", ...docked, settings: ["labels", "dark"] },
  { name: "results-light", ...docked, shows: "results" },
  { name: "results-dark", ...docked, shows: "results", settings: ["dark"] },
  { name: "pages-light", ...docked, shows: "pages" },
  { name: "pages-dark", ...docked, shows: "pages", settings: ["dark"] },
  { name: "menu-light", ...phone },
  { name: "menu-dark", ...phone, settings: ["dark"] },
];

describe.skipIf(inject("platform") !== "linux")("how the site looks", () => {
  beforeAll(() => commands.reduceMotion());

  it.each(views)("$name", async ({ name, path, width, height, settings = [], shows }) => {
    await page.viewport(width, height);
    document.body.style.margin = "0";
    const frame = document.createElement("iframe");
    frame.title = name;
    frame.name = name;
    frame.src = `${inject("site")}${path}`;
    frame.style.cssText = `display: block; border: 0; width: ${width}px; height: ${height}px`;
    document.body.replaceChildren(frame);
    await commands.siteReady(name, settings, shows);
    await expect.element(page.elementLocator(frame)).toMatchScreenshot(name, {
      screenshotOptions: { animations: "disabled", caret: "hide" },
    });
  });
});
