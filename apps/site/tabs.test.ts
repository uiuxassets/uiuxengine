import { describe, expect, it } from "vitest";
import { createStore } from "./src/store.ts";
import {
  addTab,
  closeTab,
  HOME,
  keepTab,
  keptTabs,
  openTab,
  type PageTab,
  type PageTabs,
  startTabs,
} from "./src/tabs/state.ts";

const page = (name: string): PageTab => ({ path: `/${name}/`, title: name });
const paths = (state: PageTabs) => state.tabs.map(({ path }) => path);

/** Three kept tabs, with the second shown. */
const three: PageTabs = { tabs: [page("a"), page("b"), page("c")], active: "/b/", preview: null };

describe("the page tabs", () => {
  it("opens a page in the preview's place", () => {
    const state = openTab(startTabs(page("a")), page("b"));
    expect(state).toEqual({ tabs: [page("b")], active: "/b/", preview: "/b/" });
  });

  it("opens the next page after a tab that is kept", () => {
    const kept = keepTab(startTabs(page("a")), "/a/");
    expect(kept.preview).toBeNull();
    const state = openTab(kept, page("b"));
    expect(paths(state)).toEqual(["/a/", "/b/"]);
    expect(state).toMatchObject({ active: "/b/", preview: "/b/" });
    expect(paths(openTab(three, page("d")))).toEqual(["/a/", "/b/", "/d/", "/c/"]);
  });

  it("goes to a page that is open, and leaves the preview a preview", () => {
    const state = openTab(openTab(three, page("d")), page("a"));
    expect(paths(state)).toEqual(["/a/", "/b/", "/d/", "/c/"]);
    expect(state).toMatchObject({ active: "/a/", preview: "/d/" });
  });

  it("adds a page in a kept tab after the shown one, beside the preview", () => {
    const state = addTab(openTab(three, page("d")), page("e"));
    expect(paths(state)).toEqual(["/a/", "/b/", "/d/", "/e/", "/c/"]);
    expect(state).toMatchObject({ active: "/e/", preview: "/d/" });
    expect(addTab(startTabs(page("a")), page("b"))).toEqual({
      tabs: [page("a"), page("b")],
      active: "/b/",
      preview: "/a/",
    });
  });

  it("keeps and shows a page that is open when it's added again", () => {
    const state = addTab(openTab(three, page("d")), page("d"));
    expect(paths(state)).toEqual(["/a/", "/b/", "/d/", "/c/"]);
    expect(state).toMatchObject({ active: "/d/", preview: null });
  });

  it("replaces a preview that isn't shown, where it stands", () => {
    const state = openTab(openTab(openTab(three, page("d")), page("a")), page("e"));
    expect(paths(state)).toEqual(["/a/", "/b/", "/e/", "/c/"]);
  });

  it("shows the next tab when the shown one closes, or else the one before", () => {
    expect(closeTab(three, "/b/")).toMatchObject({ active: "/c/" });
    expect(closeTab({ ...three, active: "/c/" }, "/c/")).toMatchObject({ active: "/b/" });
    expect(closeTab(three, "/a/")).toMatchObject({ active: "/b/" });
  });

  it("shows Home when the last one closes", () => {
    expect(closeTab(startTabs(page("a")), "/a/")).toEqual(startTabs(HOME));
  });

  it("ignores a tab it doesn't have", () => {
    expect(closeTab(three, "/x/")).toBe(three);
    expect(keepTab(three, "/x/")).toBe(three);
  });
});

describe("the kept tabs", () => {
  const read = (raw: string) =>
    createStore(() => ({
      getItem: () => raw,
      setItem: () => {},
      removeItem: () => {},
    })).get(keptTabs);

  it("come back as they were", () => {
    expect(read(keptTabs.serialize([page("a"), HOME]))).toEqual([page("a"), HOME]);
  });

  it.each([
    ["isn't JSON", "{"],
    ["isn't a list", '{"path":"/a/"}'],
    ["has a path on another site", '[{"path":"//example.com/","title":"a"}]'],
    ["has a script for a path", '[{"path":"javascript:alert(1)","title":"a"}]'],
    ["has no title", '[{"path":"/a/"}]'],
    ["has a page twice", JSON.stringify([page("a"), page("a")])],
    ["is too long", JSON.stringify(Array.from({ length: 51 }, (_, index) => page(`p${index}`)))],
  ])("are none when what's stored %s", (_case, raw) => {
    expect(read(raw)).toEqual([]);
  });
});
