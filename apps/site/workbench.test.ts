import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { AgentIndex } from "@uiuxengine/cli";
import { ENGINE_VERSION, linkContract } from "@uiuxengine/components";
import {
  applyDefaults,
  collectTokenRefs,
  inSpecs,
  kebab,
  specRegistry,
  stateDimensions,
  validateSpec,
  walkDesign,
} from "@uiuxengine/core";
import { collections, dataAttribute, type TokenOverrides } from "@uiuxengine/tokens";
import { describe, expect, it } from "vitest";
import { designs, siteComponents } from "./src/definitions.ts";
import { destinations, destinationURL, nodeWithURLs, withURLs } from "./src/destinations.ts";
import { icons } from "./src/icons.ts";
import { screenActions, screens } from "./src/screens.ts";
import { reactExample } from "./src/workbench/code.ts";
import { controlsOf } from "./src/workbench/controls.ts";
import {
  forcedAttributes,
  nodeIssues,
  type SpecNode,
  shownSpec,
  startNode,
  withScenario,
} from "./src/workbench/node.ts";
import {
  checkFile,
  editableTokens,
  emptyOverrides,
  enginePrimitives,
  exportCSS,
  exportFile,
  isEmpty,
  loadStored,
  overrideOf,
  primitiveOf,
  projectPrimitives,
  type StoredTokens,
  siteProblems,
  stageProperties,
  toStored,
  withOverride,
  withoutPrimitive,
  withPrimitive,
  withRenamedPrimitive,
} from "./src/workbench/overrides.ts";
import { scenarios } from "./src/workbench/scenarios.ts";
import { dependentsOf, partTokens, tokenIndex } from "./src/workbench/tokens.ts";

const agents = JSON.parse(
  readFileSync(join(import.meta.dirname, "../../registry/generated/agents.json"), "utf8"),
) as AgentIndex;
const examples = new Map(agents.definitions.map(({ id, example }) => [id, example as SpecNode]));
const contracts = new Map(siteComponents.map(({ contract }) => [contract.id, contract]));
const registry = specRegistry({
  components: siteComponents.map(({ contract }) => contract),
  icons: Object.keys(icons),
  actions: {},
  destinations,
});

const entries = siteComponents.map(({ contract }) => {
  const design = designs.get(contract.id);
  if (!design) throw new Error(`The site has no design for ${contract.id}.`);
  return { contract, design };
});

describe("the playground's screens", () => {
  it.each(screens)("$name is a valid spec by an agent", ({ spec }) => {
    const result = validateSpec(
      spec,
      specRegistry({
        components: siteComponents.map(({ contract }) => contract),
        icons: Object.keys(icons),
        actions: screenActions,
        destinations,
      }),
    );
    expect(result.ok ? [] : result.issues).toEqual([]);
  });
});

describe("the workbench", () => {
  it.each(entries)(
    "offers every prop, slot, state and event of $contract.id",
    ({ contract, design }) => {
      const controls = controlsOf(contract, design);
      expect(controls.props.map(({ name }) => name).sort()).toEqual(
        Object.keys(contract.props).sort(),
      );
      expect(controls.slots.map(({ name }) => name).sort()).toEqual(
        Object.keys(contract.slots ?? {}).sort(),
      );
      expect(controls.state.map(({ name }) => name).sort()).toEqual(
        Object.keys(contract.state ?? {}).sort(),
      );
      expect(controls.events.sort()).toEqual(Object.keys(contract.events ?? {}).sort());
    },
  );

  it.each(entries)("shows every visual state of $contract.id", ({ contract, design }) => {
    const controls = controlsOf(contract, design);
    const forced = new Set(controls.visual.map(({ name }) => name));
    for (const [name, dimension] of stateDimensions(design)) {
      // Prop dimensions follow their props, and controllable state is set in the State group.
      const shownElsewhere =
        dimension.kind === "prop" ||
        (dimension.kind === "state" && contract.state?.[dimension.state]?.event !== undefined);
      expect(forced.has(name), name).toBe(!shownElsewhere);
    }
    for (const { name, values } of controls.visual) {
      const on = values.at(-1) ?? true;
      const attributes = forcedAttributes(contract, design, {}, { [name]: on }, {});
      expect(attributes[dataAttribute(kebab(name))], name).toBeDefined();
    }
  });

  it.each(entries)(
    "starts $contract.id valid, as a spec that validates",
    ({ contract, design }) => {
      const node = startNode(contract, design, examples.get(contract.id));
      expect(nodeIssues(contract, node)).toEqual([]);
      if (inSpecs(contract)) {
        const spec = shownSpec(node, contracts, node, examples.get(contract.id));
        expect(validateSpec(spec, registry).ok).toBe(true);
      }
    },
  );

  it("has every icon the designs draw or show as a placeholder in its catalog", () => {
    const drawn = new Set<string>();
    for (const design of designs.values()) {
      walkDesign(design.root, (node) => {
        if (node.kind !== "icon") return;
        if ("icon" in node.source) drawn.add(node.source.icon.id);
        if (node.placeholder) drawn.add(node.placeholder.id);
      });
    }
    expect([...drawn].filter((id) => !(id in icons))).toEqual([]);
  });

  it("gives the stage a Link's URL, and leaves out a destination it doesn't know", () => {
    const url = (name: string) => destinationURL("../../", name);
    expect(withURLs(linkContract, { href: "home", label: "Home" }, url)).toEqual({
      href: "../../",
      label: "Home",
    });
    expect(withURLs(linkContract, { href: "toString", label: "Home" }, url)).toEqual({
      label: "Home",
    });
    expect(destinationURL("./", "home")).toBe("./");
  });

  it("gives the links inside a component's slots their URLs, groups included", () => {
    const item = (href: string) => ({ component: "uiux.nav-item", props: { href, label: "Home" } });
    const nav = (href: string): SpecNode => ({
      component: "uiux.nav",
      props: { accessibleLabel: "Main" },
      slots: {
        items: [
          item(href),
          { component: "uiux.nav-group", props: { label: "More" }, slots: { items: [item(href)] } },
        ],
      },
    });
    expect(nodeWithURLs(nav("home"), contracts, (name) => destinations[name]?.path)).toEqual(
      nav("/"),
    );
  });

  it("holds a previewed state on only while the component doesn't hold it", () => {
    const entry = entries.find(({ design }) => design.previewState !== undefined);
    if (!entry) throw new Error("No design holds a state on in previews.");
    const [state = ""] = Object.keys(entry.design.previewState ?? {});
    const closed = forcedAttributes(entry.contract, entry.design, {}, {}, { [state]: false });
    const open = forcedAttributes(entry.contract, entry.design, {}, {}, { [state]: true });
    expect(closed[dataAttribute(state)]).toBeDefined();
    expect(open[dataAttribute(state)]).toBeUndefined();
  });

  it("keeps a dimension a prop suppresses at rest", () => {
    const button = entries.find(({ contract }) => contract.id === "uiux.button");
    if (!button) throw new Error("The site has no Button.");
    const { contract, design } = button;
    expect(forcedAttributes(contract, design, {}, { pointer: "hover" }, {})).toHaveProperty(
      "data-uiux-pointer",
      "hover",
    );
    expect(
      forcedAttributes(contract, design, { disabled: true }, { pointer: "hover" }, {}),
    ).not.toHaveProperty("data-uiux-pointer");
  });

  it("validates every curated scenario against its contract", () => {
    for (const [id, list] of Object.entries(scenarios)) {
      const contract = contracts.get(id);
      const design = designs.get(id);
      expect(contract && design, id).toBeTruthy();
      if (!contract || !design) continue;
      for (const scenario of list) {
        const start = startNode(contract, design, examples.get(id));
        const node = withScenario(start, scenario);
        expect(nodeIssues(contract, node), `${id}: ${scenario.title}`).toEqual([]);
        if (inSpecs(contract)) {
          const spec = shownSpec(node, contracts, start, examples.get(id));
          const result = validateSpec(spec, registry);
          expect(result.ok ? [] : result.issues, `${id}: ${scenario.title}`).toEqual([]);
        }
      }
    }
  });

  it("indexes every token a design binds, with its values in every mode", () => {
    const index = tokenIndex(collections, designs.values());
    for (const { design } of entries) {
      for (const path of collectTokenRefs(design)) {
        const entry = index.get(path);
        expect(entry, `${design.component}: ${path}`).toBeDefined();
        expect(entry?.uses.some((use) => use.component === design.component)).toBe(true);
        const collection = collections.find(({ id }) => id === entry?.collection);
        expect(entry?.modes.map(({ mode }) => mode)).toEqual(collection?.modes);
      }
    }
    const primary = index.get("color.action.primary.bg");
    const [reference] = primary?.modes[0]?.chain.slice(1) ?? [];
    expect(reference).toMatch(/^palette\./);
    const reached = dependentsOf(index, reference ?? "");
    expect(reached.tokens).toContain("color.action.primary.bg");
    expect(reached.components).toContain("uiux.button");
  });

  it("attributes each part's tokens to the rule that last set them", () => {
    const button = entries.find(({ contract }) => contract.id === "uiux.button");
    if (!button) throw new Error("The site has no Button.");
    const fill = (states: Record<string, string>) =>
      partTokens(button.design, {
        props: applyDefaults(button.contract, { variant: "primary", label: "Save" }),
        states,
      }).find(({ part, property }) => part === "root" && property === "style.fill");
    expect(fill({})).toEqual({
      part: "root",
      property: "style.fill",
      token: "color.action.primary.bg",
      rule: "primary",
    });
    expect(fill({ pointer: "hover" })).toMatchObject({
      token: "color.action.primary.bg-hover",
      rule: "primary-hover",
    });
  });

  it("writes React with per-icon imports and initial state as default props", () => {
    const code = reactExample(
      {
        component: "uiux.select",
        props: { accessibleLabel: "Fruit" },
        slots: {
          options: [
            { component: "uiux.option", props: { value: "pear", label: "Pear" } },
            { component: "uiux.option", props: { value: "fig", label: "Fig" } },
          ],
        },
        state: { value: "fig" },
      },
      () => "@uiuxengine/react",
    );
    expect(code).toContain('import { Option, Select } from "@uiuxengine/react";');
    expect(code).toContain('defaultValue="fig"');
    expect(code).toContain('\n          <Option value="fig" label="Fig" />\n');
    expect(
      reactExample(
        { component: "uiux.empty-state", slots: { icon: { type: "icon", id: "inbox" } } },
        () => "./blocks/empty-state/empty-state.tsx",
      ),
    ).toContain('import { IconInbox } from "@uiuxicons/react/icons/inbox";');
  });
});

describe("token overrides on the site", () => {
  const engine = ENGINE_VERSION;
  const valid = (candidate: unknown) => {
    const { overrides, issues } = checkFile(candidate, engine);
    expect(issues).toEqual([]);
    return overrides as TokenOverrides;
  };
  const brand = primitiveOf("color", "#5b3df5");
  if ("error" in brand) throw new Error(brand.error);
  const withBrand = valid(withPrimitive(emptyOverrides(engine), "brand.600", brand.token));
  const pointed = valid(
    withOverride(withBrand, "color-mode", "light", "color.action.primary.bg", "site.brand.600"),
  );

  it("reads what's typed as a color, pixels or milliseconds", () => {
    expect(primitiveOf("dimension", "12px")).toMatchObject({ token: { $value: { value: 12 } } });
    expect(primitiveOf("duration", "240 ms")).toEqual({
      token: { $type: "duration", $value: { value: 240, unit: "ms" } },
    });
    expect(primitiveOf("duration", "fast")).toHaveProperty("error");
    expect(primitiveOf("fontWeight", "500")).toHaveProperty("error");
  });

  it("offers every color, theme and density token, and primitives of the same type", () => {
    expect(new Set(editableTokens.map(({ collection }) => collection))).toEqual(
      new Set(["color-mode", "theme", "density"]),
    );
    expect(enginePrimitives("color")).toContain("palette.blue.700");
    expect(enginePrimitives("dimension")).not.toContain("palette.blue.700");
    expect(projectPrimitives(withBrand).map(({ path }) => path)).toEqual(["site.brand.600"]);
  });

  it("reads typed values, and refuses what isn't a color or dimension", () => {
    expect(primitiveOf("dimension", "32px")).toEqual({
      token: { $type: "dimension", $value: { value: 32, unit: "px" } },
    });
    expect(primitiveOf("color", "blue")).toHaveProperty("error");
    expect(primitiveOf("dimension", "-4")).toHaveProperty("error");
    expect(primitiveOf("fontWeight", "600")).toHaveProperty("error");
  });

  it("points a token at a primitive per mode, previews only that mode, and goes back", () => {
    expect(overrideOf(pointed, "color-mode", "light", "color.action.primary.bg")).toBe(
      "site.brand.600",
    );
    expect(overrideOf(pointed, "color-mode", "dark", "color.action.primary.bg")).toBeUndefined();
    expect(stageProperties(pointed, { "color-mode": "light", density: "standard" })).toEqual({
      "--site-brand-600": "#5b3df5",
      "--uiux-color-action-primary-bg": "var(--site-brand-600)",
    });
    expect(
      stageProperties(pointed, { "color-mode": "dark", density: "standard" }),
    ).not.toHaveProperty("--uiux-color-action-primary-bg");
    const back = valid(
      withOverride(pointed, "color-mode", "light", "color.action.primary.bg", undefined),
    );
    expect(back.overrides).toEqual({});
  });

  it("renames a primitive by key, and removes the overrides of one it removes", () => {
    const renamed = valid(withRenamedPrimitive(pointed, "brand.600", "accent"));
    expect(renamed.primitives).toEqual({
      site: { accent: { ...brand.token, $extensions: { uiuxengine: { key: "site.brand.600" } } } },
    });
    expect(overrideOf(renamed, "color-mode", "light", "color.action.primary.bg")).toBe(
      "site.accent",
    );
    expect(isEmpty(valid(withoutPrimitive(renamed, "accent")))).toBe(true);
  });

  it("exports a file the check reads back unchanged, and its CSS", () => {
    expect(valid(JSON.parse(exportFile(pointed)))).toEqual(pointed);
    expect(exportFile(pointed).endsWith("}\n")).toBe(true);
    expect(exportCSS(pointed)).toContain("--site-brand-600: #5b3df5;");
    expect(exportCSS(emptyOverrides(engine))).toBe("");
  });

  it("allows the whole site only while the docs keep their contrast", () => {
    expect(siteProblems(pointed)).toEqual([]);
    const pale = primitiveOf("color", "#f4f4f5");
    if ("error" in pale) throw new Error(pale.error);
    const faded = valid(
      withOverride(
        valid(withPrimitive(emptyOverrides(engine), "pale", pale.token)),
        "color-mode",
        "light",
        "color.fg.default",
        "site.pale",
      ),
    );
    expect(siteProblems(faded)).toContainEqual(
      expect.objectContaining({ foreground: "color.fg.default", mode: "light" }),
    );
    const { stored, notice, changed } = loadStored(
      JSON.stringify(toStored(faded, "site", engine)),
      engine,
    );
    expect(stored?.scope).toBe("preview");
    expect(notice).toMatch(/previews only/);
    expect(changed).toBe(true);
  });

  it("keeps what's stored, and clears or trims what this Engine can't use", () => {
    const saved = JSON.stringify(toStored(pointed, "site", engine));
    expect(loadStored(saved, engine)).toEqual({ stored: JSON.parse(saved), changed: false });
    expect(loadStored(null, engine)).toEqual({ stored: undefined, changed: false });
    expect(loadStored("{", engine)).toMatchObject({ stored: undefined, changed: true });
    const { tokenOverridesVersion: _version, engineVersion, ...rest } = JSON.parse(saved);
    const version1 = JSON.stringify({ ...rest, format: 1, engine: engineVersion });
    expect(loadStored(version1, engine)).toEqual({
      stored: undefined,
      notice: "Saved token overrides were in an old format and were cleared.",
      changed: true,
    });

    const record = toStored(pointed, "preview", engine);
    const stale = JSON.parse(JSON.stringify(record)) as StoredTokens & {
      file: { overrides: { "color-mode": { light: Record<string, unknown> } } };
    };
    stale.file.overrides["color-mode"].light.gone = {
      $type: "color",
      $value: "{palette.blue.700}",
    };
    const trimmed = loadStored(JSON.stringify(stale), engine);
    expect(trimmed.stored?.file).toEqual(pointed);
    expect(trimmed.notice).toBe("Dropped 1 saved entry this Engine doesn't accept.");
    expect(trimmed.changed).toBe(true);
  });
});
