import { buildManifest } from "@uiuxengine/components";
import { describe, expect, it } from "vitest";
import { compare, componentSetState, type NodeProps, planSync } from "../plan/index.ts";
import { separatedPositions, upgradeAppliedNode, upgradeAppliedSet } from "./read.ts";

const [button] = planSync(buildManifest()).componentSets;
if (!button) throw new Error("Expected a Button component set.");
const labelled = button.variants.find((variant) => variant.values.loading === "true");
if (!labelled) throw new Error("Expected a loading Button.");
const root = labelled.root.props;
if (root.kind !== "frame") throw new Error("Expected a frame.");

describe("applied state", () => {
  it("reads one horizontal padding from an earlier sync as both sides", () => {
    const { paddingLeft: _left, paddingRight, ...rest } = root;
    const stored = { ...rest, paddingX: paddingRight } as unknown as NodeProps;
    const actual = { ...root, paddingLeft: paddingRight };
    const applied = upgradeAppliedNode(stored, actual, false);
    expect(compare(root, { actual, applied }).status).toBe("update");
  });

  it("never takes a variant's name, which every sync writes, for an edit made in Figma", () => {
    const actual = { ...root, paddingLeft: root.paddingRight };
    const stored = { ...actual, name: "variant=primary, size=sm, hasLabel=true, loading=true" };
    expect(compare(root, { actual, applied: stored }).status).toBe("conflict");
    const applied = upgradeAppliedNode(stored, actual, true);
    expect(compare(root, { actual, applied }).status).toBe("update");
  });

  it("never takes the variant properties Figma derives from variant names for an edit", () => {
    const desired = componentSetState(button);
    const applied = {
      ...desired,
      properties: desired.properties.filter(({ name }) => name !== "hasTrailingIcon"),
    };
    expect(upgradeAppliedSet(applied, desired)).toEqual(desired);
    const edited = {
      ...desired,
      properties: desired.properties.filter(({ type }) => type !== "INSTANCE_SWAP"),
    };
    expect(upgradeAppliedSet(edited, desired)).toEqual(edited);
  });
});

describe("separatedPositions", () => {
  const node = (id: string, x: number, y: number, height: number, type = "COMPONENT_SET") =>
    ({
      type,
      x,
      y,
      width: 400,
      height,
      getSharedPluginData: () => id,
    }) as unknown as SceneNode;

  it("moves the sets a grown set covers below it, in order, and leaves the rest", () => {
    const button = node("engine.button", 0, 0, 1000);
    const input = node("engine.input", 0, 500, 200);
    const select = node("engine.select", 0, 820, 300);
    const beside = node("engine.menu", 1000, 100, 300);
    const moves = separatedPositions({ children: [select, beside, input, button] } as never);
    expect([...moves]).toEqual([
      [input, 1120],
      [select, 1440],
    ]);
  });

  it("moves an Engine set off a component of the project's, never the component", () => {
    const own = node("", 0, 0, 300, "COMPONENT");
    const dialog = node("engine.dialog", 0, 200, 300);
    expect([...separatedPositions({ children: [dialog, own] } as never)]).toEqual([[dialog, 420]]);
  });

  it("lists nothing when no set overlaps another", () => {
    const sets = [node("engine.button", 0, 0, 300), node("engine.input", 0, 420, 300)];
    expect(separatedPositions({ children: sets } as never).size).toBe(0);
  });
});
