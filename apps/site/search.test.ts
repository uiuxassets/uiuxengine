import { describe, expect, it } from "vitest";
import { type SearchEntry, searchEntries } from "./src/search.ts";

const entries: SearchEntry[] = [
  { kind: "page", title: "Theming and density", detail: "Guide", path: "/docs/theming/" },
  {
    kind: "heading",
    title: "Change a button",
    detail: "Theming and density",
    path: "/docs/theming/#change-a-button",
  },
  { kind: "page", title: "Link Button", detail: "Component", path: "/components/link-button/" },
  { kind: "page", title: "Button", detail: "Component", path: "/components/button/" },
  { kind: "prop", title: "size", detail: "Button prop", path: "/components/button/#props" },
  { kind: "prop", title: "iconEnd", detail: "Button prop", path: "/components/button/#props" },
  {
    kind: "event",
    title: "valueChange",
    detail: "Select event",
    path: "/components/select/#events",
  },
  { kind: "page", title: "Select", detail: "Component", path: "/components/select/" },
  { kind: "token", title: "color.bg.canvas", path: "/tokens/#color.bg.canvas" },
  { kind: "token", title: "size.4", path: "/tokens/#size.4" },
  { kind: "version", title: "0.14.0", detail: "Changelog", path: "/changelog/#0-14-0" },
];
const found = (text: string, limit?: number) =>
  searchEntries(entries, text, limit).map(({ title, detail }) =>
    detail?.endsWith("prop") ? `${detail}: ${title}` : title,
  );

describe("the site's search", () => {
  it("finds nothing for no text, or for a word that isn't there", () => {
    expect(found("")).toEqual([]);
    expect(found("   ")).toEqual([]);
    expect(found("button zebra")).toEqual([]);
  });

  it("puts the name itself first, then names with the word, then what belongs to it", () => {
    expect(found("button")).toEqual([
      "Button",
      "Link Button",
      "Change a button",
      "Button prop: size",
      "Button prop: iconEnd",
    ]);
  });

  it("puts names that start with the text before names with a word that does", () => {
    expect(found("s")).toEqual(expect.arrayContaining(["Select", "Button prop: size", "size.4"]));
    expect(found("li")[0]).toBe("Link Button");
    expect(found("b").slice(0, 2)).toEqual(["Button", "Link Button"]);
  });

  it("finds words in any order and case, in a name or what it belongs to", () => {
    expect(found("DENSITY theming")[0]).toBe("Theming and density");
    expect(found("size button")).toEqual(["Button prop: size"]);
    expect(found("  button   size ")).toEqual(["Button prop: size"]);
  });

  it("finds the parts of names in code", () => {
    expect(found("end")[0]).toBe("Button prop: iconEnd");
    expect(found("color.bg")).toEqual(["color.bg.canvas"]);
    expect(found("canvas")).toEqual(["color.bg.canvas"]);
    expect(found("bg can")).toEqual(["color.bg.canvas"]);
    expect(found("0.14")).toEqual(["0.14.0"]);
  });

  it("finds an event by the name of its React prop", () => {
    expect(found("valueChange")).toEqual(["valueChange"]);
    expect(found("onValueChange")).toEqual(["valueChange"]);
  });

  it("stops at the limit", () => {
    expect(found("button", 2)).toEqual(["Button", "Link Button"]);
  });
});
