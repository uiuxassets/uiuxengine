import { buttonContract, components, dialogContract } from "@uiuxengine/components";
import { describe, expect, it } from "vitest";
import { componentsById, defineReactComponent, eventProp, reactComponents } from "./registry.ts";
import { specComponents } from "./runtime/index.ts";

describe("React registry", () => {
  it("has exactly one React component for every Engine definition", () => {
    const defined = components.map(({ contract }) => contract);
    expect(reactComponents.map((entry) => entry.contract)).toEqual(defined);
    for (const entry of reactComponents) {
      expect(defined).toContain(entry.contract);
    }
  });

  it("is what the spec runtime renders, and specs use all but Tabs, Toolbar and Dialog", () => {
    expect([...componentsById().values()]).toEqual(reactComponents);
    expect(specComponents.map((contract) => contract.id)).toEqual([
      "engine.button",
      "engine.input",
      "engine.menu-item",
      "engine.menu",
      "engine.option",
      "engine.select",
      "engine.checkbox",
      "engine.segment",
      "engine.segmented-control",
      "engine.field",
      "engine.link",
      "engine.link-button",
    ]);
  });

  it("refuses a host component with an Engine component's id", () => {
    expect(() => componentsById([{ contract: dialogContract, component: () => null }])).toThrow(
      "engine.dialog is registered twice.",
    );
  });

  it("maps contract events to handler props", () => {
    expect(eventProp("press")).toBe("onPress");
  });

  it("rejects components that can't accept their contract's spec props", () => {
    defineReactComponent({
      contract: buttonContract,
      // @ts-expect-error `variant` must accept every value the contract allows.
      component: (_props: { variant?: "primary" }) => null,
    });
  });
});
