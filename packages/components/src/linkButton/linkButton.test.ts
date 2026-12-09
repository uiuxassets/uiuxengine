import { applyDefaults, icon, resolveDesign } from "@uiuxengine/core";
import { describe, expect, it } from "vitest";
import { buttonContract, buttonDesign, linkButtonContract, linkButtonDesign } from "../index.ts";

const linkButton = (
  props: Record<string, unknown>,
  states: Record<string, string | boolean> = {},
) =>
  resolveDesign(linkButtonDesign, {
    props: applyDefaults(linkButtonContract, { href: "/", label: "Docs", ...props }),
    states,
  });

const button = (props: Record<string, unknown>, states: Record<string, string | boolean> = {}) =>
  resolveDesign(buttonDesign, {
    props: applyDefaults(buttonContract, { label: "Docs", ...props }),
    states,
  });

/** What a part looks like, without its placeholder or the conditions for loading. */
const look = (part: ReturnType<typeof button>["children"][number]) => ({
  id: part.id,
  ...("style" in part ? { style: part.style } : {}),
  ...("layout" in part ? { layout: part.layout } : {}),
});

describe("link button design", () => {
  it("has Button's variants, sizes and default", () => {
    for (const name of ["variant", "size"] as const) {
      const { description: _, ...own } = linkButtonContract.props[name];
      const { description: __, ...theirs } = buttonContract.props[name];
      expect(own).toEqual(theirs);
    }
  });

  it("takes Button's look for every variant, size, icon and pointer state", () => {
    for (const variant of ["primary", "secondary", "ghost", "danger"]) {
      for (const size of ["sm", "md", "lg"]) {
        for (const pointer of ["rest", "hover", "pressed"]) {
          for (const content of [
            {},
            { leadingIcon: icon("play") },
            { trailingIcon: icon("arrow-right") },
            { label: undefined, accessibleLabel: "Docs", leadingIcon: icon("play") },
          ]) {
            const props = { variant, size, ...content };
            const states = { pointer, focus: true };
            const { children: ownParts, ...own } = linkButton(props, states);
            const { children: theirParts, ...theirs } = button(props, states);
            const where = `${variant} ${size} ${pointer}`;
            expect(own, where).toEqual({ ...theirs, id: own.id });
            expect(ownParts.map(look), where).toEqual(
              theirParts.filter((part) => part.id !== "spinner").map(look),
            );
          }
        }
      }
    }
  });

  it("has no spinner, and nothing for loading or disabled", () => {
    expect(linkButton({}).children.map((part) => part.id)).toEqual([
      "leading-icon",
      "label",
      "trailing-icon",
    ]);
    expect(Object.keys(linkButtonDesign.states)).toEqual(["pointer", "focus"]);
  });
});
