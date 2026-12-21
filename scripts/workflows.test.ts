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

  it("uses the Cloudflare token only in a read-only job of the cloudflare environment", () => {
    const users = workflows.filter(({ text }) => text.includes("CLOUDFLARE_API_TOKEN"));
    expect(users.map(({ file }) => file)).toEqual(["pages.yml"]);
    const jobs = users[0]?.text.split(/^ {2}(?=\S)/m) ?? [];
    const deploying = jobs.filter((job) => job.includes("CLOUDFLARE_API_TOKEN"));
    expect(deploying).toHaveLength(1);
    expect(deploying[0]).toMatch(/\n {4}environment:\n {6}name: cloudflare\n/);
    expect(deploying[0]).toMatch(/\n {4}permissions:\n {6}contents: read\n {4}\S/);
  });

  it.each(workflows)(
    "$file passes the deploy token's environment on when it calls pages.yml",
    ({ text }) => {
      const calls = text.split(/^ {2}(?=\S)/m).filter((job) => job.includes("workflows/pages.yml"));
      for (const call of calls) expect(call).toMatch(/\n {4}secrets: inherit\n/);
    },
  );

  it.each(workflows)("$file doesn't leave the token in the checkout", ({ text }) => {
    const checkouts = text.match(/actions\/checkout@/g)?.length ?? 0;
    expect(text.match(/persist-credentials: false/g)?.length ?? 0).toBe(checkouts);
  });
});
