import { alias, collections, px, withKey } from "@uiuxengine/tokens";
import { describe, expect, it } from "vitest";
import { identityIssues, resolveRename } from "./identity.ts";
import {
  checkIdentity,
  createManifest,
  defineContract,
  defineDesign,
  type IdentityRecord,
  identityEntries,
  prop,
  slot,
  specRegistry,
  validateProps,
  validateSpec,
} from "./index.ts";

const contract = defineContract({
  id: "test.tag",
  name: "tag",
  version: "1.0.0",
  props: {
    tone: prop.enum(["plain", "brand"], { valueKeys: { brand: "accent" } }),
    caption: prop.text({ key: "label" }),
  },
  slots: { glyph: slot.icon({ key: "icon" }) },
  semantics: { role: "generic" },
});

const design = defineDesign({
  component: "test.tag",
  axes: ["tone"],
  states: {},
  root: {
    id: "root",
    kind: "frame",
    layout: { direction: "horizontal" },
    style: {},
    children: [
      {
        id: "text",
        key: "label",
        kind: "text",
        content: { prop: "caption" },
        placeholder: "Tag",
        style: {},
      },
    ],
  },
  rules: [],
});

const records: IdentityRecord[] = [
  { kind: "component", from: "test.chip", to: "test.tag", since: "1.1.0" },
  { kind: "prop", component: "test.tag", from: "label", to: "text", since: "1.1.0" },
  { kind: "prop", component: "test.tag", from: "text", to: "caption", since: "1.2.0" },
  {
    kind: "value",
    component: "test.tag",
    prop: "tone",
    from: "accent",
    to: "brand",
    since: "1.1.0",
  },
  { kind: "slot", component: "test.tag", from: "icon", to: "glyph", since: "1.1.0" },
];

const input = { collections, components: [{ contract, design }] };

describe("rename records", () => {
  it("follow chains to the current name", () => {
    expect(resolveRename(records, "prop", "label", { component: "test.tag" })).toBe("caption");
    expect(resolveRename(records, "prop", "caption", { component: "test.tag" })).toBeUndefined();
    expect(resolveRename(records, "prop", "label", { component: "test.other" })).toBeUndefined();
  });

  it("explain renamed props, slots and values instead of calling them unknown", () => {
    const result = validateProps(contract, { label: "a", icon: {}, tone: "accent" }, { records });
    expect(result.issues.map((issue) => issue.message)).toEqual([
      '"label" was renamed to "caption".',
      '"icon" was renamed to "glyph".',
      '"accent" was renamed to "brand".',
    ]);
  });

  it("explain a renamed component in a spec", () => {
    const result = validateSpec(
      { component: "test.chip" },
      specRegistry({ components: [contract], icons: () => true, actions: {}, records }),
    );
    expect(result.issues[0]?.message).toBe('"test.chip" was renamed to "test.tag".');
  });

  it("are rejected when the old name is still in use or the new one doesn't exist", () => {
    const issues = identityIssues(identityEntries(input), [
      { kind: "prop", component: "test.tag", from: "caption", to: "label", since: "1.0.0" },
      { kind: "prop", component: "test.tag", from: "title", to: "heading", since: "1.0.0" },
    ]);
    expect(issues.map((issue) => issue.message)).toEqual([
      'prop "caption" of test.tag is still in use. A record\'s "from" must be a former name.',
      'prop "title" of test.tag is renamed to "heading", which doesn\'t exist.',
    ]);
  });
});

describe("keys", () => {
  it("must be unique where they identify something", () => {
    const reused = defineContract({
      ...contract,
      props: { ...contract.props, label: prop.text() },
    });
    const issues = identityIssues(
      identityEntries({ collections, components: [{ contract: reused, design }] }),
      [],
    );
    expect(issues.map((issue) => issue.message)).toEqual([
      'prop "label" and prop "caption" share the key "label". A new name that reuses a former one needs its own key.',
    ]);
  });

  it("must be the same in every mode of a token", () => {
    const [primitives] = collections;
    if (!primitives) throw new Error("No primitives.");
    const modes = {
      id: "modes",
      name: "Modes",
      modes: ["a", "b"],
      defaultMode: "a",
      modeAttribute: "data-test",
      tokens: {
        a: { gap: withKey(alias("dimension", "size.4"), "space") },
        b: { gap: px(8) },
      },
    };
    expect(() =>
      createManifest({
        engineVersion: "1.0.0",
        collections: [primitives, modes],
        iconDefaults: { variant: "line", weight: "regular" },
        components: [],
      }),
    ).toThrow('Token "gap" has a different key in mode "b".');
  });
});

describe("the baseline guard", () => {
  const baseline = identityEntries(input);

  it("accepts renames that keep keys and have records", () => {
    const renamed = defineContract({
      ...contract,
      props: { ...contract.props, caption: prop.text({ key: "label" }) },
    });
    expect(checkIdentity(baseline, identityEntries(input), records)).toEqual([]);
    expect(
      checkIdentity(
        baseline,
        identityEntries({ collections, components: [{ contract: renamed, design }] }),
        records,
      ),
    ).toEqual([]);
  });

  it("reports a rename without a record", () => {
    const current = identityEntries({
      collections,
      components: [
        {
          contract: {
            ...contract,
            props: { tone: contract.props.tone, title: prop.text({ key: "label" }) },
          },
          design,
        },
      ],
    });
    expect(checkIdentity(baseline, current, records).map((issue) => issue.message)).toEqual([
      'prop "caption" is now "title" but has no rename record.',
    ]);
  });

  it("reports a changed key or a removal without a record", () => {
    const { caption: _caption, ...props } = contract.props;
    const current = identityEntries({
      collections,
      components: [{ contract: { ...contract, props }, design }],
    });
    expect(checkIdentity(baseline, current, records).map((issue) => issue.path)).toEqual([
      "prop.caption",
    ]);
    const removal: IdentityRecord = {
      kind: "prop",
      component: "test.tag",
      from: "caption",
      removed: true,
      since: "2.0.0",
    };
    expect(checkIdentity(baseline, current, [...records, removal])).toEqual([]);
  });

  it("covers everything inside a removed component with the component's record", () => {
    const removal: IdentityRecord = {
      kind: "component",
      from: "test.tag",
      removed: true,
      since: "2.0.0",
    };
    expect(
      checkIdentity(baseline, identityEntries({ collections, components: [] }), [removal]),
    ).toEqual([]);
  });
});
