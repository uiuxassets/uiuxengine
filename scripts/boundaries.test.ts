import { readFileSync } from "node:fs";
import { join } from "node:path";
import { components } from "@uiuxengine/components";
import { collections, emitTokensCSS } from "@uiuxengine/tokens";
import { describe, expect, it } from "vitest";
import { repoRoot } from "./artifacts.ts";

const frameworkFree = ["tokens", "core", "components", "fixtures"];
const forbidden = /^(react|react-dom|@uiuxicons\/|@figma\/|vue|svelte|solid-js)/;

function manifestOf(name: string) {
  return JSON.parse(readFileSync(join(repoRoot, "packages", name, "package.json"), "utf8")) as {
    dependencies?: Record<string, string>;
    peerDependencies?: Record<string, string>;
    devDependencies?: Record<string, string>;
  };
}

describe("package boundaries", () => {
  it.each(frameworkFree)("%s depends on no framework, DOM or icon library", (name) => {
    const manifest = manifestOf(name);
    const dependencies = Object.keys({
      ...manifest.dependencies,
      ...manifest.peerDependencies,
      ...manifest.devDependencies,
    });
    expect(dependencies.filter((dependency) => forbidden.test(dependency))).toEqual([]);
  });

  it("keeps tokens free of dependencies", () => {
    expect(manifestOf("tokens").dependencies ?? {}).toEqual({});
  });
});

describe("platform CSS", () => {
  const defined = new Set(emitTokensCSS(collections).match(/--ue-[a-z0-9-]+(?=:)/g));
  const names = components.map(({ contract }) => contract.name);

  it.each(names)("%s exists and references only variables that tokens.css defines", (name) => {
    const css = readFileSync(
      join(repoRoot, `packages/components/src/${name}/${name}.platform.css`),
      "utf8",
    );
    const used = [...new Set(css.match(/--ue-[a-z0-9-]+/g))];
    expect(used.filter((variable) => !defined.has(variable))).toEqual([]);
  });
});
