import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { ENGINE_VERSION } from "@uiuxengine/components";
import { describe, expect, it } from "vitest";
import { repoRoot } from "./artifacts.ts";

const guides = "apps/site/content/docs";
const files = [
  ...readdirSync(join(repoRoot, guides)).map((file) => `${guides}/${file}`),
  "docs/DISTRIBUTION.md",
];

/** The Engine versions a doc's examples name: in registry URLs, records and ranges. */
function engineVersions(text: string): string[] {
  const patterns = [
    /uiuxengine\.com\/r\/v\/(\d+\.\d+\.\d+)/g,
    /"engineVersion": "([^"]+)"/g,
    /"engineRange": "\^?([^"]+)"/g,
    /@uiuxengine\/[a-z]+(?:@|": "\^?)(\d+\.\d+\.\d+)/g,
  ];
  return patterns.flatMap((pattern) => [...text.matchAll(pattern)].map((match) => match[1] ?? ""));
}

describe("Engine versions in the guides and DISTRIBUTION", () => {
  it("are the current one", () => {
    const outdated = files.flatMap((file) =>
      engineVersions(readFileSync(join(repoRoot, file), "utf8"))
        .filter((version) => version !== ENGINE_VERSION)
        .map((version) => `${file}: ${version} should be ${ENGINE_VERSION}`),
    );
    expect(outdated).toEqual([]);
  });

  it("are found in every form the docs use", () => {
    expect(
      engineVersions(
        'https://uiuxengine.com/r/v/1.2.3 "engineVersion": "1.2.4" "engineRange": "^1.2.5" @uiuxengine/react@1.2.6 "@uiuxengine/core": "^1.2.7"',
      ),
    ).toEqual(["1.2.3", "1.2.4", "1.2.5", "1.2.6", "1.2.7"]);
  });
});
