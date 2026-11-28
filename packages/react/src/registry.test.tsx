import { buttonContract, components } from "@uiuxengine/components";
import { describe, expect, it } from "vitest";
import { defineReactComponent, eventProp, reactComponents } from "./registry.ts";
import { specComponents } from "./runtime/index.ts";

describe("React registry", () => {
  it("has exactly one React component for every Engine definition", () => {
    const defined = components.map(({ contract }) => contract);
    expect(reactComponents.map((entry) => entry.contract)).toEqual(defined);
    for (const entry of reactComponents) {
      expect(defined).toContain(entry.contract);
    }
  });

  it("is what the spec runtime renders and describes", () => {
    expect(specComponents).toEqual(reactComponents.map((entry) => entry.contract));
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
