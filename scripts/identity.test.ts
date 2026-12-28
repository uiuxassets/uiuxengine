import { components } from "@uiuxengine/components";
import { checkIdentity, identityEntries } from "@uiuxengine/core";
import { fixtureRevisions } from "@uiuxengine/fixtures";
import { blocks } from "@uiuxengine/registry";
import { describe, expect, it } from "vitest";

// The fixture revisions stand in for releases, so the guard's cases don't depend on real renames.
const [first, second, third] = fixtureRevisions;
if (!first || !second || !third) throw new Error("Expected three fixture revisions.");

describe("the identity baseline guard", () => {
  it("accepts renames that keep their keys and have records", () => {
    expect(checkIdentity(identityEntries(first), identityEntries(second), second.records)).toEqual(
      [],
    );
  });

  it("rejects renames that records can't describe", () => {
    // The third revision swaps two token names and reuses the slot's former name. Records map
    // old names to new ones, so neither can be described, and after a release both would need
    // a removal and a new key instead. Before the first release that is allowed.
    const messages = (from: typeof first) =>
      checkIdentity(identityEntries(from), identityEntries(third), third.records).map(
        (issue) => issue.message,
      );
    const swap = [
      'token "fixture.outline" is now "fixture.emphasis" but has no rename record.',
      'token "fixture.emphasis" is now "fixture.outline" but has no rename record.',
    ];
    expect(messages(second)).toEqual(swap);
    expect(messages(first)).toEqual([
      'token "fixture.outline" is now "fixture.emphasis" but has no rename record.',
      'token "fixture.highlight" is now "fixture.outline" but has no rename record.',
      'slot "icon" is now "glyph" but has no rename record.',
    ]);
  });
});

describe("the Engine's names", () => {
  it("leave the first words that belong to other official products (ADR 0057)", () => {
    const owned = new Set(["icon", "chart"]);
    const names = [...components, ...blocks].map(({ contract }) => contract.id);
    expect(names.length).toBeGreaterThan(components.length);
    expect(names.filter((id) => owned.has(id.split(/[.-]/)[1] ?? ""))).toEqual([]);
  });
});
