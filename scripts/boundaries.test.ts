import { readdirSync, readFileSync } from "node:fs";
import { dirname, join, resolve, sep } from "node:path";
import { components } from "@uiuxengine/components";
import { componentAlias } from "@uiuxengine/core";
import { collections, emitTokensCSS } from "@uiuxengine/tokens";
import { describe, expect, it } from "vitest";
import { repoRoot } from "./artifacts.ts";

const frameworkFree = ["tokens", "core", "components", "fixtures"];
const packageNames = readdirSync(join(repoRoot, "packages"));
const forbidden = /^(react|react-dom|@uiuxicons\/|@figma\/|vue|svelte|solid-js)/;

function manifestOf(name: string) {
  return JSON.parse(readFileSync(join(repoRoot, "packages", name, "package.json"), "utf8")) as {
    dependencies?: Record<string, string>;
    peerDependencies?: Record<string, string>;
    devDependencies?: Record<string, string>;
    exports?: Record<string, unknown>;
  };
}

/** Module specifiers imported by the TypeScript sources under `dir`, with absolute files. */
function importsUnder(dir: string): { file: string; specifier: string }[] {
  const root = join(repoRoot, dir);
  return readdirSync(root, { recursive: true, encoding: "utf8" })
    .filter((file) => /\.tsx?$/.test(file))
    .flatMap((file) =>
      [...readFileSync(join(root, file), "utf8").matchAll(/\bfrom\s+"([^"]+)"/g)].map((match) => ({
        file: join(root, file),
        specifier: match[1] ?? "",
      })),
    );
}

/** Whether a specifier is an entry point a package's `exports` lists. */
function isPublicEntry(specifier: string): boolean {
  const match = /^@uiuxengine\/([a-z-]+)(\/.*)?$/.exec(specifier);
  if (!match?.[1]) return !specifier.startsWith(".");
  const exports = manifestOf(match[1]).exports ?? {};
  return `.${match[2] ?? ""}` in exports;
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

  it("keeps figma's code on core only, its fixtures included", () => {
    expect(Object.keys(manifestOf("figma").dependencies ?? {})).toEqual(["@uiuxengine/core"]);
    const product = importsUnder("packages/figma/src").filter(
      ({ file }) => !/\.test\.tsx?$/.test(file),
    );
    expect(
      product
        .map(({ specifier }) => specifier)
        .filter((specifier) => !specifier.startsWith(".") && specifier !== "@uiuxengine/core"),
    ).toEqual([]);
  });

  const outsiders = [
    "packages/fixtures/src",
    "apps/site/src",
    ...readdirSync(join(repoRoot, "registry/blocks")).map((block) => `registry/blocks/${block}`),
  ];
  it.each(outsiders)(
    "lets %s, which another publisher could have written, use public entry points only",
    (dir) => {
      const source = join(repoRoot, dir);
      const imports = importsUnder(dir);
      expect(imports.length).toBeGreaterThan(0);
      const reaching = imports.filter(({ file, specifier }) =>
        specifier.startsWith(".")
          ? !resolve(dirname(file), specifier).startsWith(source + sep)
          : !isPublicEntry(specifier),
      );
      expect(reaching).toEqual([]);
    },
  );

  it.each(packageNames)("keeps %s independent of the registry", (name) => {
    expect(Object.keys(manifestOf(name).dependencies ?? {})).not.toContain("@uiuxengine/registry");
    const product = importsUnder(`packages/${name}/src`).filter(
      ({ file }) => !/\.test\.tsx?$/.test(file),
    );
    expect(
      product.filter(
        ({ file, specifier }) =>
          specifier.startsWith("@uiuxengine/registry") ||
          (specifier.startsWith(".") &&
            resolve(dirname(file), specifier).startsWith(join(repoRoot, "registry") + sep)),
      ),
    ).toEqual([]);
  });

  it.each(["tokens", "core", "components", "react"])(
    "keeps %s free of the tools built on it",
    (name) => {
      const manifest = manifestOf(name);
      const dependencies = Object.keys({ ...manifest.dependencies, ...manifest.peerDependencies });
      expect(
        dependencies.filter((dependency) =>
          /^(@uiuxengine\/(cli|mcp)|@modelcontextprotocol\/)/.test(dependency),
        ),
      ).toEqual([]);
    },
  );
});

describe("platform CSS", () => {
  const defined = new Set(emitTokensCSS(collections).match(/--uiux-[a-z0-9-]+(?=:)/g));
  const names = components.map(({ contract }) => componentAlias(contract.id));

  it.each(names)("%s exists and references only variables that tokens.css defines", (name) => {
    const css = readFileSync(
      join(repoRoot, `packages/components/src/${name}/${name}.platform.css`),
      "utf8",
    );
    const used = [...new Set(css.match(/--uiux-[a-z0-9-]+/g))];
    expect(used.filter((variable) => !defined.has(variable))).toEqual([]);
  });
});
