import { describe, expect, it } from "vitest";
import {
  APPLY_SETTINGS,
  colorMode,
  createStore,
  density,
  LAYOUT_VERSION,
  layout,
  panelAttribute,
  SECTION_LABELS,
  sectionLabels,
  sizeProperty,
} from "./src/store.ts";

/** An in-memory localStorage. */
function memory(entries: Record<string, string> = {}) {
  const items = new Map(Object.entries(entries));
  return {
    items,
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => void items.set(key, value),
    removeItem: (key: string) => void items.delete(key),
  };
}

/** Storage that refuses every call, as some private windows do. */
const refusing = {
  getItem: (): string | null => {
    throw new Error("SecurityError");
  },
  setItem: () => {
    throw new Error("QuotaExceededError");
  },
  removeItem: () => {
    throw new Error("SecurityError");
  },
};

const saved = (panels: Record<string, unknown>, version: unknown = LAYOUT_VERSION) =>
  JSON.stringify({ version, panels });

const allOpen = { sidebar: true, inspector: true, bottom: true };

describe("the site's store", () => {
  it("reads a valid layout", () => {
    const storage = memory({ [layout.key]: saved({ ...allOpen, inspector: false }) });
    const store = createStore(() => storage);
    expect(store.get(layout).panels).toEqual({ ...allOpen, inspector: false });
  });

  it("reads the tabs a layout chose, and the default for a tab it doesn't know", () => {
    const raw = JSON.stringify({
      version: LAYOUT_VERSION,
      panels: allOpen,
      tabs: { output: "events", narrow: "sideways" },
    });
    const store = createStore(() => memory({ [layout.key]: raw }));
    expect(store.get(layout).tabs).toEqual({ output: "events", narrow: "inspector" });
  });

  it("keeps a version 1 layout's panels, gives it the defaults, and stores it as version 3", () => {
    const storage = memory({ [layout.key]: saved({ ...allOpen, inspector: false }, 1) });
    const store = createStore(() => storage);
    expect(store.get(layout)).toEqual({
      panels: { ...allOpen, inspector: false },
      tabs: { output: "react", narrow: "inspector" },
      sizes: { sidebar: null, inspector: null, bottom: null },
    });
    expect(JSON.parse(storage.items.get(layout.key) ?? "").version).toBe(3);
  });

  it("keeps a version 2 layout's panels and tabs, and gives it the default sizes", () => {
    const raw = JSON.stringify({
      version: 2,
      panels: { ...allOpen, bottom: false },
      tabs: { output: "spec", narrow: "output" },
      sizes: { sidebar: 300 },
    });
    expect(createStore(() => memory({ [layout.key]: raw })).get(layout)).toEqual({
      panels: { ...allOpen, bottom: false },
      tabs: { output: "spec", narrow: "output" },
      sizes: { sidebar: null, inspector: null, bottom: null },
    });
  });

  it("reads the sizes a layout chose, and the default for a size that isn't whole pixels", () => {
    const raw = JSON.stringify({
      version: LAYOUT_VERSION,
      panels: allOpen,
      sizes: { sidebar: 280, inspector: "wide", bottom: -4 },
    });
    expect(createStore(() => memory({ [layout.key]: raw })).get(layout).sizes).toEqual({
      sidebar: 280,
      inspector: null,
      bottom: null,
    });
    for (const size of [12.5, 0, 1e9, null]) {
      const odd = JSON.stringify({
        version: LAYOUT_VERSION,
        panels: allOpen,
        sizes: { bottom: size },
      });
      expect(createStore(() => memory({ [layout.key]: odd })).get(layout).sizes.bottom).toBeNull();
    }
  });

  it.each([
    ["missing", undefined],
    ["not JSON", "{"],
    ["of another version", saved({ ...allOpen, sidebar: false }, 4)],
    ["without a version", JSON.stringify({ panels: { ...allOpen, sidebar: false } })],
    ["missing a panel", saved({ sidebar: false, inspector: true })],
    ["with a panel that isn't a boolean", saved({ ...allOpen, bottom: "no" })],
    ["null", "null"],
  ])("falls back to the default layout for data that is %s, and clears it", (_, raw) => {
    const storage = memory(raw === undefined ? {} : { [layout.key]: raw });
    const store = createStore(() => storage);
    expect(store.get(layout)).toEqual(layout.fallback);
    expect(storage.items.has(layout.key)).toBe(false);
  });

  it("falls back to every default when storage refuses, and keeps changes for the page", () => {
    const store = createStore(() => refusing);
    expect(store.get(layout)).toEqual(layout.fallback);
    expect(store.get(colorMode)).toBe("system");
    expect(() =>
      store.set(layout, { ...layout.fallback, panels: { ...allOpen, sidebar: false } }),
    ).not.toThrow();
    expect(store.get(layout).panels.sidebar).toBe(false);
  });

  it("works without storage at all", () => {
    const store = createStore(() => undefined);
    expect(store.get(density)).toBe("standard");
    store.set(density, "compact");
    expect(store.get(density)).toBe("compact");
  });

  it("stores only what differs from the default", () => {
    const storage = memory();
    const store = createStore(() => storage);
    store.set(colorMode, "dark");
    expect(storage.items.get(colorMode.key)).toBe("dark");
    store.set(colorMode, "system");
    expect(storage.items.has(colorMode.key)).toBe(false);
    store.set(layout, { ...layout.fallback, panels: { ...allOpen, bottom: false } });
    expect(JSON.parse(storage.items.get(layout.key) ?? "")).toEqual({
      version: LAYOUT_VERSION,
      panels: { ...allOpen, bottom: false },
      tabs: { output: "react", narrow: "inspector" },
      sizes: { sidebar: null, inspector: null, bottom: null },
    });
  });

  it("drops a color mode it doesn't know", () => {
    const storage = memory({ [colorMode.key]: "purple" });
    expect(createStore(() => storage).get(colorMode)).toBe("system");
    expect(storage.items.has(colorMode.key)).toBe(false);
  });

  it("tells subscribers about changes, including those from other tabs", () => {
    const storage = memory();
    const store = createStore(() => storage);
    let calls = 0;
    const unsubscribe = store.subscribe(colorMode, () => calls++);
    store.set(colorMode, "dark");
    expect(calls).toBe(1);

    storage.items.set(colorMode.key, "light");
    store.changed(colorMode.key);
    expect(calls).toBe(2);
    expect(store.get(colorMode)).toBe("light");

    unsubscribe();
    store.set(colorMode, "dark");
    expect(calls).toBe(2);
  });
});

describe("the script that applies settings before paint", () => {
  /** Runs the head script against storage and returns the root element's attributes. */
  function apply(storage: object): Record<string, string> {
    const attributes: Record<string, string> = {};
    const root = {
      dataset: new Proxy(attributes, {
        set: (target, key, value) => {
          target[`data-${String(key).replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)}`] =
            value;
          return true;
        },
      }),
      setAttribute: (name: string, value: string) => {
        attributes[name] = value;
      },
      style: {
        setProperty: (name: string, value: string) => {
          attributes[name] = value;
        },
      },
    };
    new Function("localStorage", "document", APPLY_SETTINGS)(storage, { documentElement: root });
    return attributes;
  }

  it("applies what the store would read", () => {
    const storage = memory({
      [colorMode.key]: "dark",
      [density.key]: "compact",
      [sectionLabels.key]: "shown",
      [layout.key]: saved({ sidebar: false, inspector: true, bottom: false }),
    });
    expect(apply(storage)).toEqual({
      "data-uiux-color-mode": "dark",
      "data-uiux-density": "compact",
      [SECTION_LABELS]: "",
      [panelAttribute("sidebar")]: "",
      [panelAttribute("bottom")]: "",
    });
  });

  it("applies a layout's sizes as custom properties, and only whole pixels", () => {
    const raw = JSON.stringify({
      version: LAYOUT_VERSION,
      panels: { ...allOpen, inspector: false },
      sizes: { sidebar: 280, inspector: 400, bottom: 12.5 },
    });
    expect(apply(memory({ [layout.key]: raw }))).toEqual({
      [panelAttribute("inspector")]: "",
      [sizeProperty("sidebar")]: "280px",
      [sizeProperty("inspector")]: "400px",
    });
    const older = JSON.stringify({ version: 2, panels: allOpen, sizes: { sidebar: 280 } });
    expect(apply(memory({ [layout.key]: older }))).toEqual({});
  });

  it("applies a version 1 layout's panels too", () => {
    const storage = memory({ [layout.key]: saved({ ...allOpen, bottom: false }, 1) });
    expect(apply(storage)).toEqual({ [panelAttribute("bottom")]: "" });
  });

  it("applies nothing for data the store would reject, or storage that refuses", () => {
    const rejected = [
      saved({ ...allOpen, sidebar: false }, 4),
      saved({ sidebar: false }),
      "{",
      JSON.stringify({ version: LAYOUT_VERSION, panels: { ...allOpen, inspector: 0 } }),
    ];
    for (const raw of rejected) {
      expect(apply(memory({ [layout.key]: raw })), raw).toEqual({});
      expect(createStore(() => memory({ [layout.key]: raw })).get(layout), raw).toEqual(
        layout.fallback,
      );
    }
    expect(apply(memory({ [colorMode.key]: "purple" }))).toEqual({});
    expect(apply(memory({ [sectionLabels.key]: "sometimes" }))).toEqual({});
    expect(apply(refusing)).toEqual({});
  });
});
