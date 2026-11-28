import { checkIdentity, identityEntries } from "@uiuxengine/core";
import { fixtureRevisions } from "@uiuxengine/fixtures";
import { describe, expect, it } from "vitest";

// No release exists yet, so the guard in `pnpm generate` has no baseline. These use fixture
// revisions as baselines instead.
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
