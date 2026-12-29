import { buildManifest } from "@uiuxengine/components";
import { fixtureOverriddenPaths, fixtureTokenFile } from "@uiuxengine/fixtures";
import { checkTokenOverrides, collections, type TokenOverrides } from "@uiuxengine/tokens";
import { describe, expect, it } from "vitest";
import { diffSync, planSync, summarize } from "./index.ts";
import { appliedSnapshot } from "./testing.ts";

const overrides = checkTokenOverrides(fixtureTokenFile, { collections })
  .overrides as TokenOverrides;
const engine = planSync(buildManifest());
const project = planSync(buildManifest({ tokens: overrides }));
const pending = (changes: ReturnType<typeof diffSync>) =>
  changes.filter(({ status }) => status !== "unchanged");

describe("a project's token overrides in Figma", () => {
  it("update only the overridden variables in place, and add only the project's collection", () => {
    const changes = pending(diffSync(project, appliedSnapshot(engine)));
    expect(
      changes.map(({ kind, id, status, fields }) => `${status} ${kind} ${id} ${fields.join(",")}`),
    ).toEqual([
      ...fixtureOverriddenPaths.map((path) => `update variable ${path} values`),
      "create collection fixture.primitives ",
      "create variable fixture.brand.600 ",
    ]);
  });

  it("puts the project's primitives in a hidden collection with no scopes, as the Engine's", () => {
    const collection = project.collections.find(({ id }) => id === "fixture.primitives");
    expect(collection?.modes).toEqual(["value"]);
    for (const variable of collection?.variables ?? []) {
      expect(variable.hiddenFromPublishing).toBe(true);
      expect(variable.scopes).toEqual([]);
    }
    const bg = project.collections
      .find(({ id }) => id === "color-mode")
      ?.variables.find(({ path }) => path === "color.action.primary.bg");
    expect(bg?.values.light).toEqual({ alias: "fixture.brand.600" });
  });

  it("leave nothing to do after an apply", () => {
    expect(pending(diffSync(project, appliedSnapshot(project)))).toEqual([]);
  });

  it("go back to the Engine's defaults when removed, and report the project's primitives obsolete", () => {
    const synced = appliedSnapshot(project);
    const changes = diffSync(engine, synced);
    expect(pending(changes).map(({ id, status }) => `${status} ${id}`)).toEqual(
      fixtureOverriddenPaths.map((path) => `update ${path}`),
    );
    expect(summarize(changes, synced).obsolete.sort()).toEqual([
      "fixture.brand.600",
      "fixture.primitives",
    ]);
  });
});
