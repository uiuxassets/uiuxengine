import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { repoRoot } from "./artifacts.ts";

const skipped = /(^|\/)(node_modules|dist|build|\.git|\.vitest|coverage)(\/|$)/;

/** Docs, generated output and source: everything that tells people or agents what to run. */
const files = readdirSync(repoRoot, { recursive: true, encoding: "utf8" }).filter(
  (file) =>
    !skipped.test(file) &&
    /\.(md|txt|json|ts|tsx|html|yml)$/.test(file) &&
    file !== "scripts/commands.test.ts",
);

/** What `npx` is asked to run, from shell lines and from MCP configurations. */
function npxTargets(text: string): string[] {
  const shell = [...text.matchAll(/\bnpx\s+(?:-\S+\s+)*([^\s"'`]+)/g)].map((match) => match[1]);
  const json = [...text.matchAll(/"npx",\s*"args":\s*\[\s*"([^"]+)"/g)].map((match) => match[1]);
  return [...shell, ...json].filter((target): target is string => target !== undefined);
}

describe("commands in docs and generated output", () => {
  it("run Engine tools by their scoped package names, never names anyone could register", () => {
    const unscoped = files.flatMap((file) =>
      npxTargets(readFileSync(join(repoRoot, file), "utf8"))
        .filter((target) => !target.startsWith("@uiuxengine/"))
        .map((target) => `${file}: npx ${target}`),
    );
    expect(unscoped).toEqual([]);
  });

  it("finds unscoped commands", () => {
    expect(npxTargets('npx engine add x\n{"command": "npx", "args": ["engine-mcp"]}')).toEqual([
      "engine",
      "engine-mcp",
    ]);
  });
});
