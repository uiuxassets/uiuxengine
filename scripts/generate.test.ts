import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { components } from "@uiuxengine/components";
import { componentAlias, componentClass } from "@uiuxengine/core";
import { cssVar, flattenTokens, primitives } from "@uiuxengine/tokens";
import { describe, expect, it } from "vitest";
import { repoRoot, staleArtifacts } from "./artifacts.ts";

const packageFolder = join(repoRoot, "packages/components");

/** A shipped component's hand-written CSS, in the folder named after its id. */
function platformCSS(id: string): string {
  const file = componentAlias(id) ?? id;
  return readFileSync(join(packageFolder, "src", file, `${file}.platform.css`), "utf8");
}

describe("generated files", () => {
  it("match the definitions (run `pnpm generate` if this fails)", () => {
    expect(staleArtifacts()).toEqual([]);
  });

  it("include no component CSS but the shipped components'", () => {
    const files = readdirSync(join(packageFolder, "generated")).filter((f) => f.endsWith(".css"));
    const shipped = components.map(({ contract }) => `${componentAlias(contract.id)}.css`);
    expect(files.sort()).toEqual([...shipped, "components.css"].sort());
  });
});

describe("component CSS", () => {
  it("uses no primitive, except in a shadow's layers (ADR 0013)", () => {
    const names = new Set(flattenTokens(primitives.tokens.value).map(({ path }) => cssVar(path)));
    for (const { contract } of components) {
      const generated = join(packageFolder, "generated", `${componentAlias(contract.id)}.css`);
      const css = readFileSync(generated, "utf8").replace(/--_uiux-shadow: [^;]+;/g, "");
      const used = `${css}\n${platformCSS(contract.id)}`.match(/--uiux-[a-z0-9-]+/g) ?? [];
      expect(
        used.filter((name) => names.has(name)),
        contract.id,
      ).toEqual([]);
    }
  });

  it("names keyframes like classes, after their component", () => {
    for (const { contract } of components) {
      for (const [, name] of platformCSS(contract.id).matchAll(/@keyframes\s+([\w-]+)/g)) {
        expect(name, contract.id).toMatch(new RegExp(`^${componentClass(contract)}-`));
      }
    }
  });
});
