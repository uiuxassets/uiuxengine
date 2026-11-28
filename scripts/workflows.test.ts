import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { repoRoot } from "./artifacts.ts";

const folder = join(repoRoot, ".github/workflows");
const workflows = readdirSync(folder)
  .filter((file) => file.endsWith(".yml"))
  .map((file) => ({ file, text: readFileSync(join(folder, file), "utf8") }));

/** Workflows that need an OIDC token: npm trusted publishing and GitHub Pages. */
const minting = new Set(["publish.yml", "pages.yml"]);

describe("workflows", () => {
  it.each(workflows)("$file pins every action by commit", ({ text }) => {
    const unpinned = [...text.matchAll(/uses:\s*(\S+)/g)]
      .map((match) => match[1] ?? "")
      .filter((action) => !action.startsWith("./.github/workflows/"))
      .filter((action) => !/@[0-9a-f]{40}$/.test(action));
    expect(unpinned).toEqual([]);
  });

  it.each(workflows)("$file calls only workflows that exist", ({ text }) => {
    for (const [, path = ""] of text.matchAll(/uses:\s*\.\/(\.github\/workflows\/\S+)/g)) {
      expect(existsSync(join(repoRoot, path)), path).toBe(true);
    }
  });

  it.each(workflows)("$file starts from a read-only token", ({ text }) => {
    expect(text).toMatch(/^permissions:\n {2}contents: read\n/m);
    expect(text).not.toMatch(/contents: write|write-all/);
  });

  it.each(workflows)(
    "$file mints OIDC tokens only if it publishes or deploys",
    ({ file, text }) => {
      expect(text.includes("id-token: write")).toBe(minting.has(file));
    },
  );

  it.each(workflows)("$file doesn't leave the token in the checkout", ({ text }) => {
    const checkouts = text.match(/actions\/checkout@/g)?.length ?? 0;
    expect(text.match(/persist-credentials: false/g)?.length ?? 0).toBe(checkouts);
  });
});
