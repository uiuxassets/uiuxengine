import { describe, expect, it } from "vitest";
import {
  APPLY_SETTINGS,
  createStore,
  density,
  LAYOUT_VERSION,
  layout,
  panelAttribute,
  theme,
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

  it.each([
    ["missing", undefined],
    ["not JSON", "{"],
    ["of another version", saved({ ...allOpen, sidebar: false }, 2)],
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
    expect(store.get(theme)).toBe("system");
    expect(() => store.set(layout, { panels: { ...allOpen, sidebar: false } })).not.toThrow();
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
    store.set(theme, "dark");
    expect(storage.items.get(theme.key)).toBe("dark");
    store.set(theme, "system");
    expect(storage.items.has(theme.key)).toBe(false);
    store.set(layout, { panels: { ...allOpen, bottom: false } });
    expect(JSON.parse(storage.items.get(layout.key) ?? "")).toEqual({
      version: LAYOUT_VERSION,
      panels: { ...allOpen, bottom: false },
    });
  });

  it("drops a theme it doesn't know", () => {
    const storage = memory({ [theme.key]: "purple" });
    expect(createStore(() => storage).get(theme)).toBe("system");
    expect(storage.items.has(theme.key)).toBe(false);
  });

  it("tells subscribers about changes, including those from other tabs", () => {
    const storage = memory();
    const store = createStore(() => storage);
    let calls = 0;
    const unsubscribe = store.subscribe(theme, () => calls++);
    store.set(theme, "dark");
    expect(calls).toBe(1);

    storage.items.set(theme.key, "light");
    store.changed(theme.key);
    expect(calls).toBe(2);
    expect(store.get(theme)).toBe("light");

    unsubscribe();
    store.set(theme, "dark");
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
          target[`data-${String(key)}`] = value;
          return true;
        },
      }),
      setAttribute: (name: string, value: string) => {
        attributes[name] = value;
      },
    };
    new Function("localStorage", "document", APPLY_SETTINGS)(storage, { documentElement: root });
    return attributes;
  }

  it("applies what the store would read", () => {
    const storage = memory({
      [theme.key]: "dark",
      [density.key]: "compact",
      [layout.key]: saved({ sidebar: false, inspector: true, bottom: false }),
    });
    expect(apply(storage)).toEqual({
      "data-theme": "dark",
      "data-density": "compact",
      [panelAttribute("sidebar")]: "",
      [panelAttribute("bottom")]: "",
    });
  });

  it("applies nothing for data the store would reject, or storage that refuses", () => {
    const rejected = [
      saved({ ...allOpen, sidebar: false }, 2),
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
    expect(apply(memory({ [theme.key]: "purple" }))).toEqual({});
    expect(apply(refusing)).toEqual({});
  });
});
