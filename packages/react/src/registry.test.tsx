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

  it("is what the spec runtime renders, and specs use all but the tabs, Splitter and Tooltip", () => {
    expect([...componentsById().values()]).toEqual(reactComponents);
    expect(specComponents.map((contract) => contract.id)).toEqual([
      "uiux.button",
      "uiux.input",
      "uiux.textarea",
      "uiux.menu-item",
      "uiux.menu",
      "uiux.option",
      "uiux.select",
      "uiux.checkbox",
      "uiux.segment",
      "uiux.segmented-control",
      "uiux.field",
      "uiux.link-button",
      "uiux.toolbar",
      "uiux.code-block",
      "uiux.link",
      "uiux.badge",
      "uiux.heading",
      "uiux.text",
      "uiux.stack",
      "uiux.disclosure",
      "uiux.dialog",
      "uiux.nav-item",
      "uiux.nav-group",
      "uiux.nav",
      "uiux.bar",
      "uiux.panel",
    ]);
  });

  it("refuses a host component with an Engine component's id", () => {
    expect(() => componentsById([{ contract: dialogContract, component: () => null }])).toThrow(
      "uiux.dialog is registered twice.",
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
