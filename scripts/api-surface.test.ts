import { readdirSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { repoRoot } from "./artifacts.ts";

interface PackageJson {
  name: string;
  version: string;
  private?: boolean;
  exports: Record<string, string | Record<string, string>>;
}

interface ExportedName {
  name: string;
  type: boolean;
}

const packages = readdirSync(join(repoRoot, "packages"))
  .map((dir) => ({
    dir: join(repoRoot, "packages", dir),
    json: JSON.parse(
      readFileSync(join(repoRoot, "packages", dir, "package.json"), "utf8"),
    ) as PackageJson,
  }))
  .filter(({ json }) => !json.private)
  .sort((a, b) => a.json.name.localeCompare(b.json.name));

/** The names a source module exports, following `export *` into the modules it re-exports. */
function exportedNames(file: string): ExportedName[] {
  const source = readFileSync(file, "utf8");
  const names: ExportedName[] = [];
  for (const [, typeOnly, list] of source.matchAll(/^export\s+(type\s+)?\{([^}]*)\}/gm)) {
    for (const item of (list ?? "").split(",").map((part) => part.trim())) {
      if (!item) continue;
      const type = Boolean(typeOnly) || item.startsWith("type ");
      const name =
        item
          .replace(/^type\s+/, "")
          .split(/\s+as\s+/)
          .pop() ?? item;
      names.push({ name, type });
    }
  }
  const declaration =
    /^export\s+(?:declare\s+)?(?:async\s+)?(function\*?|const|let|class|interface|type)\s+([A-Za-z_$][\w$]*)/gm;
  for (const [, kind, name] of source.matchAll(declaration)) {
    if (name) names.push({ name, type: kind === "interface" || kind === "type" });
  }
  for (const [, typeOnly, target] of source.matchAll(
    /^export\s+(type\s+)?\*\s+from\s+["']([^"']+)["']/gm,
  )) {
    for (const entry of exportedNames(resolve(dirname(file), target ?? ""))) {
      names.push({ ...entry, type: entry.type || Boolean(typeOnly) });
    }
  }
  return names;
}

const entryPoints = packages.flatMap(({ dir, json }) =>
  Object.entries(json.exports).flatMap(([subpath, target]) =>
    typeof target === "object" && target["@uiuxengine/source"]
      ? [
          {
            specifier: subpath === "." ? json.name : `${json.name}/${subpath.slice(2)}`,
            file: join(dir, target["@uiuxengine/source"]),
            names: exportedNames(join(dir, target["@uiuxengine/source"])).sort((a, b) =>
              a.name.localeCompare(b.name),
            ),
          },
        ]
      : [],
  ),
);

describe("published packages", () => {
  it("share one version", () => {
    const versions = new Set(packages.map(({ json }) => json.version));
    expect([...versions]).toHaveLength(1);
  });

  it("are the seven the release publishes", () => {
    expect(packages.map(({ json }) => json.name)).toEqual(
      ["cli", "components", "core", "figma", "mcp", "react", "tokens"].map(
        (name) => `@uiuxengine/${name}`,
      ),
    );
  });

  const license = readFileSync(join(repoRoot, "LICENSE"), "utf8");
  it.each(packages)(
    "$json.name has the metadata npm shows, its license and a README",
    ({ dir }) => {
      const json = JSON.parse(readFileSync(join(dir, "package.json"), "utf8")) as Record<
        string,
        unknown
      >;
      expect(json).toMatchObject({
        license: "MIT",
        author: { name: "UI/UX Engine", email: "hello@uiuxengine.com" },
        homepage: expect.stringMatching(/^https:\/\/uiuxengine\.com\//),
        bugs: "https://github.com/uiuxassets/uiuxengine/issues",
        repository: {
          url: "git+https://github.com/uiuxassets/uiuxengine.git",
          directory: `packages/${dir.split(/[/\\]/).pop()}`,
        },
        publishConfig: { access: "public" },
      });
      expect(readFileSync(join(dir, "LICENSE"), "utf8")).toBe(license);
      expect(readFileSync(join(dir, "README.md"), "utf8")).toMatch(/^# @uiuxengine\//);
    },
  );
});

describe("public API", () => {
  it("matches the recorded surface", async () => {
    const lines: string[] = [];
    for (const { json } of packages) {
      lines.push(`${json.name} exports: ${Object.keys(json.exports).join(" ")}`);
    }
    for (const { specifier, names } of entryPoints) {
      lines.push("", specifier);
      for (const { name, type } of names) lines.push(`  ${type ? "type " : ""}${name}`);
    }
    await expect(`${lines.join("\n")}\n`).toMatchFileSnapshot("./api-surface.txt");
  });

  it.each(entryPoints)(
    "$specifier exports at runtime exactly the values it declares",
    async ({ file, names }) => {
      const module = (await import(file)) as Record<string, unknown>;
      const values = names.filter((entry) => !entry.type).map((entry) => entry.name);
      expect(Object.keys(module).sort()).toEqual([...new Set(values)].sort());
    },
  );
});
