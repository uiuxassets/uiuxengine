import { Ajv2020 } from "ajv/dist/2020.js";
import { describe, expect, it } from "vitest";
import {
  applyTokenOverrides,
  checkTokenOverrides,
  collections,
  createTokenResolver,
  emitTokenOverridesCSS,
  emitTokensCSS,
  flattenTokens,
  parseHex,
  type TokenCollection,
  type TokenOverrides,
  type TokenRecord,
  tokenOverrideProperties,
  tokenOverridesSchema,
} from "./index.ts";

type Json = { [key: string]: unknown };

const brand = parseHex("#5b3df5");
const PRIMARY = "color.action.primary";

const sample = (): Json => ({
  tokenOverridesVersion: 3,
  engineVersion: "0.5.0",
  namespace: "acme",
  primitives: {
    acme: {
      brand: { "600": { $type: "color", $value: { ...brand } } },
      "tap-target": { $type: "dimension", $value: { value: 32, unit: "px" } },
    },
  },
  overrides: {
    "color-mode": {
      light: {
        color: { action: { primary: { bg: { $type: "color", $value: "{acme.brand.600}" } } } },
      },
      dark: {
        color: { action: { primary: { bg: { $type: "color", $value: "{palette.blue.700}" } } } },
      },
    },
    density: {
      compact: {
        control: {
          height: { md: { $type: "dimension", $value: "{acme.tap-target}" } },
          "padding-icon": { md: { $type: "dimension", $value: "{size.8}" } },
        },
      },
    },
  },
});

/** The sample file with values set at dot-separated paths. `undefined` deletes. */
function file(edits: Record<string, unknown> = {}): Json {
  const copy = sample();
  for (const [path, value] of Object.entries(edits)) {
    const keys = path.split(".");
    let node = copy;
    for (const key of keys.slice(0, -1)) {
      node[key] ??= {};
      node = node[key] as Json;
    }
    const last = keys.at(-1) as string;
    if (value === undefined) delete node[last];
    else node[last] = value;
  }
  return copy;
}

const check = (value: unknown, options: Partial<Parameters<typeof checkTokenOverrides>[1]> = {}) =>
  checkTokenOverrides(value, { collections, ...options });

function checked(value: unknown = file()): TokenOverrides {
  const result = check(value);
  expect(result.issues).toEqual([]);
  return result.overrides as TokenOverrides;
}

const messages = (value: unknown, options = {}) =>
  check(value, options).issues.map((issue) => issue.message);

const rename = (from: string, to: string): TokenRecord => ({
  kind: "token",
  from,
  to,
  since: "0.5.0",
});

describe("checkTokenOverrides", () => {
  it("accepts a file and returns it in canonical form", () => {
    const result = checked();
    expect(result.$schema).toBe("https://uiuxengine.com/schema/tokens-v3/token-overrides.json");
    expect(Object.keys(result.overrides)).toEqual(["color-mode", "density"]);
    expect(Object.keys(result.overrides["color-mode"] ?? {})).toEqual(["dark", "light"]);
    expect(Object.keys(result.primitives.acme ?? {})).toEqual(["brand", "tap-target"]);
  });

  it("gives the same canonical form whatever the key order", () => {
    const original = sample();
    const overrides = original.overrides as Json;
    const acme = (original.primitives as Json).acme as Json;
    const reversed = {
      ...original,
      overrides: { density: overrides.density, "color-mode": overrides["color-mode"] },
      primitives: { acme: { "tap-target": acme["tap-target"], brand: acme.brand } },
    };
    expect(JSON.stringify(checked(reversed))).toBe(JSON.stringify(checked()));
  });

  it("is its own canonical form", () => {
    const once = checked();
    expect(checked(JSON.parse(JSON.stringify(once)))).toEqual(once);
  });

  it("rejects what isn't a file", () => {
    expect(messages(null)).toEqual(["The file isn't a JSON object."]);
    expect(messages(file({ extra: 1 }))[0]).toMatch(/Unknown field/);
    expect(messages(file({ engineVersion: "next" }))[0]).toMatch(/Engine version/);
  });

  it("rejects any version of the file but the one it reads", () => {
    for (const version of [undefined, 0, 1, 2, "3"]) {
      expect(messages(file({ tokenOverridesVersion: version }))).toEqual([
        "Must be 3, the version this Engine reads.",
      ]);
    }
    expect(messages(file({ tokenOverridesVersion: 4 }))).toEqual([
      "Must be 3, the version this Engine reads. Update the Engine.",
    ]);
  });

  it("rejects the keys of version 1, alone and beside the current ones", () => {
    const { tokenOverridesVersion: _version, engineVersion, ...rest } = sample();
    const paths = (value: Json) => check(value).issues.map(({ path }) => path);
    expect(paths({ ...rest, format: 1, engine: engineVersion })).toEqual([
      "format",
      "engine",
      "tokenOverridesVersion",
      "engineVersion",
    ]);
    expect(paths({ ...sample(), format: 1, engine: engineVersion })).toEqual(["format", "engine"]);
  });

  it("warns about a file written for a newer Engine", () => {
    const result = check(file(), { engineVersion: "0.4.0" });
    expect(result.issues).toEqual([]);
    expect(result.warnings.map((warning) => warning.message)).toContain(
      "Written for Engine 0.5.0, which is newer than the installed 0.4.0.",
    );
    expect(check(file(), { engineVersion: "0.5.0" }).warnings).toEqual([]);
  });

  it("rejects a namespace that is UI/UX's or a system token root", () => {
    for (const [namespace, reason] of [
      ["uiux", /UI\/UX's namespace/],
      ["palette", /system token root/],
      ["color", /system token root/],
      ["size", /system token root/],
    ] as const) {
      const value = file({ namespace, primitives: {}, overrides: {} });
      expect(messages(value)[0], namespace).toMatch(reason);
    }
  });

  it("rejects a namespace that isn't one word", () => {
    for (const namespace of ["my-app", "acme_co", "2acme", "Acme"]) {
      const value = file({ namespace, primitives: {}, overrides: {} });
      expect(messages(value)[0], namespace).toMatch(/one word of lowercase letters and digits/);
    }
  });

  it("keeps project primitives under the namespace", () => {
    expect(messages(file({ "primitives.other": {} }))).toEqual([
      'Project primitives go in one group named after the namespace, "acme".',
    ]);
  });

  it("rejects a primitive path another collection has", () => {
    const set: TokenCollection = {
      id: "fixture.extra",
      name: "Extra",
      modes: ["value"],
      defaultMode: "value",
      tokens: { value: { acme: { brand: { "600": { $type: "color", $value: brand } } } } },
    };
    expect(messages(file(), { collections: [...collections, set] })).toEqual([
      '"acme.brand.600" already exists in the "fixture.extra" collection.',
    ]);
  });

  it("rejects primitives that would share a variable", () => {
    expect(
      messages(file({ "primitives.acme.brand-600": { $type: "color", $value: brand } })),
    ).toEqual(['"acme.brand-600" and "acme.brand.600" would both be --acme-brand-600.']);
  });

  it("checks primitive values", () => {
    const at = (value: unknown, type = "color") =>
      messages(file({ "primitives.acme.brand.600": { $type: type, $value: value } }));
    expect(at("{palette.blue.600}")).toEqual(["A primitive holds a value, not an alias."]);
    expect(at({ ...brand, components: [0, 0, 0] })[0]).toMatch(/don't match #5b3df5/);
    expect(at({ ...brand, hex: "#5b3df5ff" })[0]).toMatch(/A color is/);
    expect(at({ ...brand, alpha: 2 })).toEqual(["A color's alpha is from 0 to 1."]);
    expect(at({ value: -1, unit: "px" }, "dimension")[0]).toMatch(/at least 0/);
    expect(at({ value: 1, unit: "rem" }, "dimension")[0]).toMatch(/"px"/);
    expect(at(400, "fontWeight")).toEqual([
      "Project primitives are colors, dimensions or durations.",
    ]);
  });

  it("keeps a primitive's description and key", () => {
    const value = file({
      "primitives.acme.brand.600.$description": "Brand",
      "primitives.acme.brand.600.$extensions": { uiuxengine: { key: "acme.brand.primary" } },
    });
    const [token] = flattenTokens(checked(value).primitives);
    expect(token?.token.$description).toBe("Brand");
    expect(token?.token.$extensions).toEqual({ uiuxengine: { key: "acme.brand.primary" } });
    const bad = file({ "primitives.acme.brand.600.$extensions": { key: "x" } });
    expect(messages(bad)[0]).toMatch(/\$extensions holds only/);
  });

  it("overrides only the color mode, theme and density, in their modes", () => {
    for (const id of ["styles", "primitives"]) {
      expect(messages(file({ [`overrides.${id}`]: {} }))).toEqual([
        "Only color-mode, theme and density can be overridden.",
      ]);
    }
    expect(messages(file({ "overrides.color-mode.dim": {} }))).toEqual([
      'Color mode has no mode "dim": light, dark.',
    ]);
  });

  it("points overrides at primitives of the same type", () => {
    const at = (token: unknown) =>
      messages(file({ [`overrides.color-mode.light.${PRIMARY}.bg`]: token }));
    expect(at({ $type: "color", $value: "#ffffff" })[0]).toMatch(/alias of a primitive/);
    expect(at({ $type: "color", $value: "{color.bg.canvas}" })[0]).toMatch(/isn't a primitive/);
    expect(at({ $type: "color", $value: "{size.24}" })[0]).toMatch(/is a dimension, not a color/);
    expect(at({ $type: "dimension", $value: "{size.24}" })[0]).toMatch(/its \$type is "color"/);
    expect(at({ $type: "color", $value: "{acme.brand.700}" })).toEqual([
      'The project has no primitive "acme.brand.700".',
    ]);
    expect(at({ $type: "color", $value: "{palette.blue.950}" })).toEqual([
      'There\'s no token "palette.blue.950".',
    ]);
    expect(at({ $type: "color", $value: "{palette.blue.600}", $description: "x" })[0]).toMatch(
      /only \$type and \$value/,
    );
  });

  it("rejects paths the collection doesn't have", () => {
    const value = file({
      [`overrides.color-mode.light.${PRIMARY}.glow`]: {
        $type: "color",
        $value: "{palette.blue.600}",
      },
      "overrides.color-mode.light.size.24": { $type: "dimension", $value: "{size.28}" },
    });
    expect(messages(value)).toEqual([
      'There\'s no token "color.action.primary.glow".',
      '"size.24" isn\'t a color mode token.',
    ]);
  });

  it("follows renamed paths and references, and fails on removed ones", () => {
    const records: TokenRecord[] = [
      rename(`${PRIMARY}.fill`, `${PRIMARY}.bg`),
      rename("palette.indigo.500", "palette.blue.700"),
      { kind: "token", from: `${PRIMARY}.glow`, removed: true, since: "0.5.0" },
    ];
    const renamed = file({
      [`overrides.color-mode.dark.${PRIMARY}.bg`]: undefined,
      [`overrides.color-mode.dark.${PRIMARY}.fill`]: {
        $type: "color",
        $value: "{palette.indigo.500}",
      },
    });
    const result = check(renamed, { records });
    expect(result.issues).toEqual([]);
    expect(result.warnings.map((warning) => warning.message)).toEqual([
      '"color.action.primary.fill" was renamed to "color.action.primary.bg".',
      '"palette.indigo.500" was renamed to "palette.blue.700".',
    ]);
    expect(result.overrides?.overrides["color-mode"]?.dark).toEqual(
      checked().overrides["color-mode"]?.dark,
    );
    const gone = file({
      [`overrides.color-mode.dark.${PRIMARY}.glow`]: {
        $type: "color",
        $value: "{palette.blue.700}",
      },
    });
    expect(messages(gone, { records })).toEqual([
      '"color.action.primary.glow" was removed in Engine 0.5.0.',
    ]);
  });

  it("rejects the same path set twice through a rename", () => {
    const twice = file({
      [`overrides.color-mode.light.${PRIMARY}.fill`]: {
        $type: "color",
        $value: "{palette.blue.700}",
      },
    });
    const records = [rename(`${PRIMARY}.fill`, `${PRIMARY}.bg`)];
    expect(messages(twice, { records })[0]).toMatch(/already overridden/);
  });

  it("keeps every control at least 24 px high", () => {
    expect(messages(file({ "primitives.acme.tap-target.$value.value": 20 }))).toEqual([
      'Controls must be at least 24 px high, the WCAG 2.2 target size, but "control.height.md" is 20 px in compact.',
    ]);
  });

  it("warns when an override moves an icon off the icon-only inset", () => {
    const result = check(file({ "overrides.density.compact.control.padding-icon": undefined }));
    expect(result.issues).toEqual([]);
    expect(result.warnings).toEqual([
      {
        path: "overrides.density.compact.control.padding-icon.md",
        message:
          '"control.padding-icon.md" is 6 px in compact, but an icon-only control centers its icon 8 px in, half of "control.height.md" (32 px) minus "icon.size.md" (16 px). Icons next to a label won\'t line up with icon-only controls.',
      },
    ]);
  });

  it("points the theme's motion at a primitive, the project's own included", () => {
    const at = "overrides.theme.default.duration";
    const calm = file({
      "primitives.acme.calm": { $type: "duration", $value: { value: 240, unit: "ms" } },
      [`${at}.feedback`]: { $type: "duration", $value: "{duration.normal}" },
      [`${at}.movement`]: { $type: "duration", $value: "{acme.calm}" },
    });
    expect(check(calm)).toMatchObject({ issues: [], warnings: [] });
    const css = emitTokenOverridesCSS(collections, checked(calm));
    expect(css).toContain("--acme-calm: 240ms;");
    expect(css).toContain(
      ":root {\n  --uiux-duration-feedback: var(--uiux-duration-normal);\n  --uiux-duration-movement: var(--acme-calm);\n}",
    );
    const seconds = file({
      "primitives.acme.calm": { $type: "duration", $value: { value: 0.24, unit: "s" } },
    });
    expect(messages(seconds)).toEqual([
      'A duration is {"value": a number of at least 0, "unit": "ms"}.',
    ]);
  });

  it("warns when an override moves a track's controls off its corners", () => {
    const radius = (value: string) => ({ $type: "dimension", $value: value });
    const rounder = file({ "overrides.theme.default.radius.control": radius("{size.10}") });
    expect(check(rounder).warnings).toEqual([
      {
        path: "overrides.theme.default.radius.control-inner",
        message:
          '"radius.control-inner" is 4 px, but a control 2 px inside a track follows its corners at 8 px, "radius.control" (10 px) minus the inset. A segmented control\'s segments won\'t follow its corners.',
      },
    ]);
    const both = file({
      "overrides.theme.default.radius": {
        control: radius("{size.10}"),
        "control-inner": radius("{size.8}"),
      },
    });
    expect(check(both).warnings).toEqual([]);
    const square = file({
      "overrides.theme.default.radius": {
        control: radius("{size.0}"),
        "control-inner": radius("{size.0}"),
      },
    });
    expect(check(square).warnings).toEqual([]);
  });

  it("warns when an override breaks AA contrast", () => {
    const result = check(file({ "primitives.acme.brand.600.$value": parseHex("#c9c2ff") }));
    expect(result.issues).toEqual([]);
    expect(result.warnings[0]).toEqual({
      path: "overrides.color-mode.light",
      message: expect.stringMatching(
        /^color\.action\.primary\.fg on color\.action\.primary\.bg is 1\.\d\d:1 in light, below the 4\.5:1 WCAG AA minimum\.$/,
      ),
    });
    expect(check(file()).warnings).toEqual([]);
  });
});

describe("applyTokenOverrides", () => {
  const applied = applyTokenOverrides(collections, checked());
  const resolver = createTokenResolver(applied);

  it("changes only the overridden paths and modes, and adds the project's collection", () => {
    expect(applied.map(({ id }) => id)).toEqual([
      ...collections.map(({ id }) => id),
      "acme.primitives",
    ]);
    expect(resolver.resolve(`${PRIMARY}.bg`, { "color-mode": "light" }).chain).toEqual([
      `${PRIMARY}.bg`,
      "acme.brand.600",
    ]);
    expect(resolver.resolve(`${PRIMARY}.bg`, { "color-mode": "dark" }).value).toEqual(
      parseHex("#1d4fc4"),
    );
    expect(resolver.resolve("control.height.md", { density: "compact" }).value).toEqual({
      value: 32,
      unit: "px",
    });
    for (const collection of collections) {
      for (const mode of collection.modes) {
        for (const { path, token } of flattenTokens(collection.tokens[mode] ?? {})) {
          const overridden =
            (path === `${PRIMARY}.bg` && collection.id === "color-mode") ||
            (path === "control.height.md" && mode === "compact") ||
            (path === "control.padding-icon.md" && mode === "compact");
          if (!overridden) expect(resolver.get(path, { [collection.id]: mode })).toBe(token);
        }
      }
    }
  });

  it("keeps the Engine token's description and key", () => {
    const before = createTokenResolver(collections).get(`${PRIMARY}.bg`);
    const after = resolver.get(`${PRIMARY}.bg`);
    expect(after?.$description).toBe(before?.$description);
    expect(after?.$extensions).toEqual(before?.$extensions);
  });

  it("adds no collection when the project has no primitives", () => {
    const value = file({
      primitives: {},
      [`overrides.color-mode.light.${PRIMARY}.bg.$value`]: "{palette.blue.700}",
      "overrides.density": undefined,
    });
    expect(applyTokenOverrides(collections, checked(value)).length).toBe(collections.length);
  });
});

describe("emitTokenOverridesCSS", () => {
  const css = emitTokenOverridesCSS(collections, checked());

  it("declares the primitives and each overridden mode with the Engine's selectors", () => {
    expect(css).toBe(
      [
        ":root {",
        "  --acme-brand-600: #5b3df5;",
        "  --acme-tap-target: 32px;",
        "}",
        "",
        ':where(:root), [data-uiux-color-mode="light"] {',
        "  --uiux-color-action-primary-bg: var(--acme-brand-600);",
        "}",
        "",
        '[data-uiux-color-mode="dark"] {',
        "  --uiux-color-action-primary-bg: var(--uiux-palette-blue-700);",
        "}",
        "",
        "@media (prefers-color-scheme: dark) {",
        "  :root:not([data-uiux-color-mode]) {",
        "    --uiux-color-action-primary-bg: var(--uiux-palette-blue-700);",
        "  }",
        "}",
        "",
        '[data-uiux-density="compact"] {',
        "  --uiux-control-height-md: var(--acme-tap-target);",
        "  --uiux-control-padding-icon-md: var(--uiux-size-8);",
        "}",
        "",
      ].join("\n"),
    );
  });

  it("uses only selectors the Engine's CSS has, besides :root", () => {
    const engine = emitTokensCSS(collections);
    for (const line of css.split("\n").filter((text) => text.trimEnd().endsWith("{"))) {
      if (line === ":root {") continue;
      expect(engine).toContain(line);
    }
  });

  it("is empty for an empty file", () => {
    const empty = checked(file({ primitives: {}, overrides: {} }));
    expect(emitTokenOverridesCSS(collections, empty)).toBe("");
  });
});

describe("tokenOverrideProperties", () => {
  it("sets the primitives and the overrides of the chosen modes", () => {
    const overrides = checked();
    expect(tokenOverrideProperties(collections, overrides)).toEqual({
      "--acme-brand-600": "#5b3df5",
      "--acme-tap-target": "32px",
      "--uiux-color-action-primary-bg": "var(--acme-brand-600)",
    });
    expect(
      tokenOverrideProperties(collections, overrides, { "color-mode": "dark", density: "compact" }),
    ).toEqual({
      "--acme-brand-600": "#5b3df5",
      "--acme-tap-target": "32px",
      "--uiux-color-action-primary-bg": "var(--uiux-palette-blue-700)",
      "--uiux-control-height-md": "var(--acme-tap-target)",
      "--uiux-control-padding-icon-md": "var(--uiux-size-8)",
    });
  });
});

describe("tokenOverridesSchema", () => {
  const validate = new Ajv2020({ strict: true, allErrors: true }).compile(tokenOverridesSchema);

  it("accepts a valid file and its canonical form", () => {
    expect(validate(file()), JSON.stringify(validate.errors)).toBe(true);
    expect(validate(checked())).toBe(true);
  });

  it("rejects the shapes the check rejects", () => {
    expect(validate(file({ tokenOverridesVersion: 2 }))).toBe(false);
    expect(validate(file({ tokenOverridesVersion: 4 }))).toBe(false);
    expect(validate(file({ format: 1 }))).toBe(false);
    expect(validate(file({ engine: "0.5.0" }))).toBe(false);
    expect(validate(file({ engineVersion: undefined, engine: "0.5.0" }))).toBe(false);
    expect(validate(file({ extra: 1 }))).toBe(false);
    expect(validate(file({ "overrides.styles": {} }))).toBe(false);
    expect(validate(file({ "primitives.other": { a: {} } }))).toBe(false);
    expect(validate(file({ [`overrides.color-mode.light.${PRIMARY}.bg.$value`]: "#ffffff" }))).toBe(
      false,
    );
    expect(validate(file({ "primitives.acme.brand.600.$value": "{palette.blue.600}" }))).toBe(
      false,
    );
  });

  it("allows every Engine path segment", () => {
    const segment = new RegExp(tokenOverridesSchema.$defs.overrideGroup.propertyNames.pattern);
    for (const collection of collections) {
      for (const { path } of flattenTokens(collection.tokens[collection.defaultMode] ?? {})) {
        for (const key of path.split(".")) expect(segment.test(key), path).toBe(true);
      }
    }
  });
});
