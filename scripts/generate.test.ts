import { readFileSync } from "node:fs";
import { join } from "node:path";
import { components } from "@uiuxengine/components";
import { componentClass } from "@uiuxengine/core";
import { describe, expect, it } from "vitest";
import { repoRoot, staleArtifacts } from "./artifacts.ts";

describe("generated files", () => {
  it("match the definitions (run `pnpm generate` if this fails)", () => {
    expect(staleArtifacts()).toEqual([]);
  });
});

describe("platform CSS", () => {
  it("names keyframes like classes, after their component", () => {
    for (const { contract } of components) {
      const file = join(repoRoot, "packages/components/src", contract.name);
      const css = readFileSync(join(file, `${contract.name}.platform.css`), "utf8");
      for (const [, name] of css.matchAll(/@keyframes\s+([\w-]+)/g)) {
        expect(name, contract.id).toMatch(new RegExp(`^${componentClass(contract)}-`));
      }
    }
  });
});
