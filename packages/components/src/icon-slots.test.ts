import {
  type ComponentContract,
  icon,
  specRegistry,
  toJSONSchema,
  toSpecSchema,
  validateProps,
  validateSpec,
} from "@uiuxengine/core";
import { Ajv2020 } from "ajv/dist/2020.js";
import { describe, expect, it } from "vitest";
import { buttonContract, linkButtonContract, menuContract, menuItemContract } from "./index.ts";

type Content = { label?: string; accessibleLabel?: string; icon?: unknown; iconEnd?: unknown };

const texts = [undefined, " ", "Text"];
const icons = [undefined, icon("play")];

/** Every combination of what a control can show and be named by, a blank string included. */
function combinations(contract: ComponentContract): Content[] {
  const ends = contract.slots?.iconEnd ? icons : [undefined];
  const all = texts.flatMap((label) =>
    texts.flatMap((accessibleLabel) =>
      icons.flatMap((start) =>
        ends.map((iconEnd) => ({ label, accessibleLabel, icon: start, iconEnd })),
      ),
    ),
  );
  return all.map(
    (content) =>
      Object.fromEntries(
        Object.entries(content).filter(([, value]) => value !== undefined),
      ) as Content,
  );
}

/** The rule in words: a label with any icons, or an `icon` alone with an accessible label. */
function allowed({ label, accessibleLabel, icon, iconEnd }: Content): boolean {
  if (label?.trim()) return true;
  return Boolean(icon && accessibleLabel?.trim() && !iconEnd);
}

const isBlank = ({ label, accessibleLabel }: Content) =>
  label?.trim() === "" || accessibleLabel?.trim() === "";

const describeContent = (content: Content) => Object.entries(content).flat().join(" ") || "nothing";

const required: Record<string, { props: object; slots: object }> = {
  "uiux.button": { props: {}, slots: {} },
  "uiux.link-button": { props: { href: "docs" }, slots: {} },
  "uiux.menu": {
    props: {},
    slots: { items: [{ component: "uiux.menu-item", props: { value: "a", label: "A" } }] },
  },
};

const registry = specRegistry({
  components: [buttonContract, linkButtonContract, menuContract, menuItemContract],
  icons: ["play"],
  actions: {},
  destinations: { docs: { allowAgent: true } },
});

describe.each([buttonContract, linkButtonContract, menuContract])(
  "$id's label and icons",
  (contract) => {
    const extra = required[contract.id] ?? { props: {}, slots: {} };
    const cases = combinations(contract);
    const ajv = () => new Ajv2020({ strict: false, allErrors: true });
    const node = ({ icon, iconEnd, ...props }: Content) => ({
      component: contract.id,
      props: { ...extra.props, ...props },
      slots: { ...extra.slots, ...(icon ? { icon } : {}), ...(iconEnd ? { iconEnd } : {}) },
    });

    it("are checked in every combination", () => {
      expect(cases).toHaveLength(contract.id === "uiux.menu" ? 18 : 36);
      for (const content of cases) {
        const result = validateProps(contract, { ...extra.props, ...extra.slots, ...content });
        expect(result.ok, describeContent(content)).toBe(allowed(content));
        expect(result.issues.every((issue) => issue.code === "constraint")).toBe(true);
      }
    });

    it("are checked the same way in a spec", () => {
      for (const content of cases) {
        const result = validateSpec(node(content), registry);
        expect(result.ok, describeContent(content)).toBe(allowed(content));
      }
    });

    it("are checked by the JSON Schemas, which can't tell a blank string", () => {
      const props = ajv().compile(toJSONSchema(contract));
      const spec = ajv().compile(
        toSpecSchema({ components: registry.components, icons: ["play"] }),
      );
      for (const content of cases.filter((candidate) => !isBlank(candidate))) {
        const name = describeContent(content);
        expect(props({ ...extra.props, ...extra.slots, ...content }), name).toBe(allowed(content));
        expect(spec(node(content)), name).toBe(allowed(content));
      }
    });
  },
);

describe("an end icon without a label", () => {
  it.each([buttonContract, linkButtonContract])("is reported on $id's iconEnd", (contract) => {
    const extra = required[contract.id]?.props;
    for (const start of icons) {
      const { issues } = validateProps(contract, {
        ...extra,
        accessibleLabel: "Open",
        iconEnd: icon("play"),
        ...(start ? { icon: start } : {}),
      });
      expect(issues).toContainEqual(
        expect.objectContaining({
          code: "constraint",
          path: "iconEnd",
          message: expect.stringContaining("iconEnd follows its label. Without a label, use icon."),
        }),
      );
    }
  });
});
