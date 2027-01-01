import { collections } from "@uiuxengine/tokens";
import { describe, expect, it } from "vitest";
import { emitCSS } from "./css.ts";
import {
  type ComponentContract,
  type DesignDefinition,
  defineContract,
  defineDesign,
  prop,
  type Rule,
  slot,
} from "./index.ts";

const contract: ComponentContract = defineContract({
  id: "test.bar",
  name: "bar",
  version: "1.0.0",
  props: {
    stacked: prop.boolean({ default: false }),
    wide: prop.boolean({ default: false }),
  },
  slots: { items: slot.content({ accepts: ["test.item"], multiple: true }) },
  semantics: { role: "generic", nativeElement: "div" },
});

const stacked: Rule = {
  id: "stacked",
  when: { props: { stacked: "true" } },
  set: { root: { layout: { direction: "vertical" } } },
};

function css(rules: Rule[], minWidth?: number) {
  const design: DesignDefinition = defineDesign({
    component: "test.bar",
    axes: ["stacked", "wide"],
    states: {},
    root: {
      id: "root",
      kind: "frame",
      layout: { direction: "horizontal", width: { fixed: 480 } },
      style: { foreground: { token: "color.fg.default" } },
      children: [
        {
          id: "main",
          kind: "frame",
          layout: {
            direction: "horizontal",
            width: "fill",
            ...(minWidth === undefined ? {} : { minWidth }),
          },
          style: {},
          children: [],
        },
        {
          id: "items",
          kind: "slot",
          source: { slot: "items" },
          layout: { direction: "horizontal" },
          items: { width: "fill" },
          placeholder: [{ component: "test.item" }],
        },
      ],
    },
    rules,
  });
  return emitCSS(contract, design, collections);
}

/** The last block with this name and a selector that ends this way. */
function lastBlock(source: string, name: string, end: string): string {
  const blocks = source.split(/\n(?=\/\* )/).filter((block) => {
    const [comment, selector] = block.split("\n");
    return comment === `/* ${name} */` && selector?.endsWith(`${end} {`);
  });
  return blocks.at(-1) ?? "";
}

const main = '[data-uiux-part="main"]';

describe("children that fill a frame a rule turns", () => {
  it("fill the width across the turned frame, and no longer grow along it", () => {
    const block = lastBlock(css([stacked]), "stacked", main);
    expect(block).toContain("flex: 0 1 auto;");
    expect(block).toContain("align-self: stretch;");
  });

  it("keep their own minimum width", () => {
    const block = lastBlock(css([stacked], 120), "stacked", main);
    expect(block).toContain("min-width: 120px;");
    expect(block).not.toContain("min-width: 0");
  });

  it("are left alone when no rule turns their parent", () => {
    const wide: Rule = {
      id: "wide",
      when: { props: { wide: "true" } },
      set: { root: { layout: { gap: 24 } } },
    };
    expect(lastBlock(css([wide]), "wide", main)).toBe("");
  });

  it("include a slot's items", () => {
    const turned: Rule = {
      ...stacked,
      set: { items: { layout: { direction: "vertical" } } },
    };
    const block = lastBlock(css([turned]), "stacked", '[data-uiux-part="items"] > *');
    expect(block).toContain("align-self: stretch;");
  });

  it("take the size another rule gives them, in the turned direction, while both apply", () => {
    const sized: Rule = {
      id: "wide",
      when: { props: { wide: "true" } },
      set: { main: { layout: { width: { fixed: 200 } } } },
    };
    const source = css([stacked, sized]);
    const block = lastBlock(source, "stacked and wide", main);
    expect(block).toContain("width: 200px;");
    expect(block).toContain("align-self: auto;");
    expect(source.indexOf("/* stacked and wide */")).toBeGreaterThan(
      source.lastIndexOf("/* stacked */"),
    );
  });
});

describe("a root that fills and a rule that makes it hug", () => {
  it("has its content's width, and no longer grows in a row", () => {
    const source = emitCSS(
      contract,
      defineDesign({
        component: "test.bar",
        axes: ["stacked"],
        states: {},
        root: {
          id: "root",
          kind: "frame",
          layout: { direction: "horizontal", width: "fill" },
          style: {},
          children: [],
        },
        rules: [
          {
            id: "hug",
            when: { props: { stacked: "true" } },
            set: { root: { layout: { width: "hug" } } },
          },
        ],
      }) as DesignDefinition,
      collections,
    );
    expect(source).toContain("width: 100%;");
    expect(source.slice(source.indexOf("/* hug */"))).toContain(
      "  width: auto;\n  flex: 0 1 auto;\n",
    );
  });
});
