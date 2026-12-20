import {
  collections,
  type Token,
  type TokenCollection,
  type TokenGroup,
  type TokenRecord,
} from "@uiuxengine/tokens";
import { describe, expect, it } from "vitest";
import {
  COMPONENT_ID_PATTERN,
  type ComponentContract,
  componentAlias,
  componentClass,
  createManifest,
  type DefinitionSet,
  type DesignDefinition,
  defineContract,
  defineDesign,
  mergeDefinitionSets,
  namespaceOf,
  resolveComponentId,
} from "./index.ts";

function definition(id: string): { contract: ComponentContract; design: DesignDefinition } {
  const contract = defineContract({
    id,
    name: "box",
    version: "1.0.0",
    props: {},
    semantics: { role: "generic" },
  });
  const design = defineDesign({
    component: id,
    axes: [],
    states: {},
    root: {
      id: "root",
      kind: "frame",
      layout: { direction: "horizontal" },
      style: {},
      children: [],
    },
    rules: [],
  });
  return { contract, design };
}

const dimension: Token = { $type: "dimension", $value: { value: 4, unit: "px" } };

const collection = (id: string, tokens: TokenGroup): TokenCollection => ({
  id,
  name: id,
  modes: ["value"],
  defaultMode: "value",
  tokens: { value: tokens },
});

const manifestOf = (sets: DefinitionSet[]) =>
  createManifest({
    engineVersion: "1.0.0",
    iconDefaults: { variant: "line", weight: "regular" },
    ...mergeDefinitionSets([{ namespace: "engine", components: [], collections }, ...sets]),
  });

describe("component ids", () => {
  it("give Engine components short aliases and uiux- classes, and every other id its own prefix", () => {
    expect(componentAlias("engine.button")).toBe("button");
    expect(componentAlias("acme.button")).toBeUndefined();
    expect(resolveComponentId("button")).toBe("engine.button");
    expect(resolveComponentId("acme.button")).toBe("acme.button");
    expect(namespaceOf("acme.data-grid")).toBe("acme");
    expect(componentClass({ id: "engine.button" })).toBe("uiux-button");
    expect(componentClass({ id: "acme.data-grid" })).toBe("acme-data-grid");
  });

  it("are a one-word namespace and a kebab-case name", () => {
    for (const id of ["engine.button", "acme.data-grid", "studio2.x1", "acme.button-2"]) {
      expect(COMPONENT_ID_PATTERN.test(id), id).toBe(true);
    }
    for (const id of [
      "engine.forms.input",
      "acme-corp.button",
      "acme.data--grid",
      "acme.data-",
      "acme.dataGrid",
      "acme.data_grid",
      "2acme.button",
      "acme",
    ]) {
      expect(COMPONENT_ID_PATTERN.test(id), id).toBe(false);
    }
  });

  it("map to classes one to one, and each class back to its id", () => {
    const ids = [
      "engine.button",
      "engine.acme-button",
      "engine.data-grid",
      "acme.button",
      "acme.button-x",
      "acme.data-grid",
      "data.grid",
      "engine.engine",
      "engine.uiux",
    ];
    const classes = ids.map((id) => componentClass({ id }));
    expect(new Set(classes).size).toBe(ids.length);
    const parse = (className: string) => {
      const [prefix, ...rest] = className.split("-");
      return `${prefix === "uiux" ? "engine" : prefix}.${rest.join("-")}`;
    };
    expect(classes.map(parse)).toEqual(ids);
  });
});

describe("definition sets", () => {
  it("merge into one manifest that records each component's namespace", () => {
    const manifest = manifestOf([
      { namespace: "acme", components: [definition("acme.box")] },
      { namespace: "studio", components: [definition("studio.box")] },
    ]);
    expect(
      manifest.components.map(({ id, namespace, className }) => [id, namespace, className]),
    ).toEqual([
      ["acme.box", "acme", "acme-box"],
      ["studio.box", "studio", "studio-box"],
    ]);
  });

  it("reject components, records and collections outside their set", () => {
    const studio = collection("studio.extra", { studio: { gap: dimension } });
    expect(() =>
      mergeDefinitionSets([
        { namespace: "acme", components: [definition("studio.box")] },
        { namespace: "acme", components: [] },
        { namespace: "Bad.Name", components: [] },
        {
          namespace: "studio",
          components: [],
          collections: [studio, studio],
          records: [{ kind: "prop", component: "acme.box", from: "a", to: "b", since: "1.0.0" }],
        },
      ]),
    ).toThrow(
      [
        "Invalid definition sets:",
        'studio.box is in the "acme" set but not its namespace.',
        '"Bad.Name" isn\'t a namespace: one word of lowercase letters and digits, starting with a letter.',
        'The "studio" and "studio" sets both have a "studio.extra" collection.',
        'A record of the "studio" set is about acme.box.',
      ].join("\n"),
    );
  });

  it("reject namespaces that are UI/UX's prefix or a system token root, and words of two", () => {
    const message = (namespace: string) => {
      try {
        mergeDefinitionSets([{ namespace, components: [] }]);
        return "";
      } catch (error) {
        return (error as Error).message.split("\n")[1];
      }
    };
    expect(message("uiux")).toBe(
      "\"uiux\" is UI/UX's CSS prefix, so it can't be a namespace. Give the set and its component ids a namespace of their own.",
    );
    expect(message("color")).toMatch(/^"color" is a system token root, so it can't be a namespace/);
    expect(message("acme-corp")).toMatch(/isn't a namespace: one word/);
    expect(message("acme")).toBe("");
  });

  it("let sets share a namespace and keep their tokens under it", () => {
    const acme = collection("acme.extra", { acme: { gap: dimension } });
    const loose = collection("acme.loose", { gap: dimension, palette: { x: dimension } });
    expect(() =>
      mergeDefinitionSets([
        { namespace: "acme", components: [definition("acme.box")], collections: [acme] },
        { namespace: "acme", components: [definition("acme.other")] },
      ]),
    ).not.toThrow();
    expect(() =>
      mergeDefinitionSets([{ namespace: "acme", components: [], collections: [loose] }]),
    ).toThrow(`The "acme.loose" collection of the "acme" set has "gap", outside its namespace. Its tokens start with "acme.".
The "acme.loose" collection of the "acme" set has "palette.x", outside its namespace. Its tokens start with "acme.".`);
  });

  it("reject a component defined twice", () => {
    expect(() =>
      manifestOf([
        { namespace: "acme", components: [definition("acme.box"), definition("acme.box")] },
      ]),
    ).toThrow("acme.box is defined twice.");
  });

  it("keep icon and chart as first words for UI/UX Icons and UI/UX Charts", () => {
    const engine = (...ids: string[]) =>
      manifestOf([{ namespace: "engine", components: ids.map(definition) }]);
    for (const id of ["engine.icon", "engine.icon-button", "engine.chart", "engine.chart-bar"]) {
      expect(() => engine(id), id).toThrow(`${id}: "${id.slice(7).split("-")[0]}" as a first word`);
    }
    expect(() =>
      engine("engine.iconography", "engine.charter", "engine.button-icon"),
    ).not.toThrow();
    expect(() =>
      manifestOf([{ namespace: "acme", components: [definition("acme.icon")] }]),
    ).not.toThrow();
  });
});

describe("token variables", () => {
  const build = (extra: TokenCollection[], records: TokenRecord[] = []) =>
    createManifest({
      engineVersion: "1.0.0",
      iconDefaults: { variant: "line", weight: "regular" },
      components: [],
      collections: [...collections, ...extra],
      records,
    });
  const rename = (from: string, to: string): TokenRecord => ({
    kind: "token",
    from,
    to,
    since: "1.0.0",
  });

  it("are --uiux- for system tokens and the namespace's own otherwise", () => {
    const manifest = build([collection("acme.extra", { acme: { brand: { 600: dimension } } })]);
    const variables = manifest.tokens.collections.flatMap((entry) =>
      entry.tokens.map((token) => token.cssVar),
    );
    expect(variables).toContain("--uiux-color-fg-default");
    expect(variables).toContain("--acme-brand-600");
    expect(variables.filter((name) => !name.startsWith("--uiux-"))).toEqual(["--acme-brand-600"]);
  });

  it("reject two paths that would be one variable", () => {
    const clash = collection("acme.extra", {
      acme: { "brand-600": dimension, brand: { 600: dimension } },
    });
    expect(() => build([clash])).toThrow(
      '"acme.brand.600" and "acme.brand-600" would both be --acme-brand-600.',
    );
  });

  it("include the old names that rename records keep", () => {
    const acme = collection("acme.extra", { acme: { gap: dimension, space: dimension } });
    expect(() => build([acme], [rename("acme.old-gap", "acme.gap")])).not.toThrow();
    expect(() => build([acme], [rename("acme.space", "acme.gap")])).toThrow(
      '"acme.space" is renamed to "acme.gap" but is still a token.',
    );
    expect(() =>
      build([acme], [rename("acme.old.gap", "acme.gap"), rename("acme.old-gap", "acme.space")]),
    ).toThrow('"acme.old-gap", renamed to "acme.space", and "acme.old.gap" would both be');
  });

  it("reject a rename that would alias itself", () => {
    const acme = collection("acme.extra", { acme: { "brand-600": dimension } });
    expect(() => build([acme], [rename("acme.brand.600", "acme.brand-600")])).toThrow(
      'The rename of "acme.brand.600" to "acme.brand-600" keeps --acme-brand-600, which would alias itself.',
    );
  });
});
