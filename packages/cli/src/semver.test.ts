import { describe, expect, it } from "vitest";
import { isOlder, satisfies } from "./semver.ts";

describe("satisfies", () => {
  it.each([
    ["0.1.0", "^0.1.0", true],
    ["0.1.4", "^0.1.0", true],
    ["0.2.0", "^0.1.0", false],
    ["0.0.9", "^0.1.0", false],
    ["1.4.0", "^1.2.0", true],
    ["2.0.0", "^1.2.0", false],
    ["0.0.3", "^0.0.3", true],
    ["0.0.4", "^0.0.3", false],
    ["0.1.0", "0.1.0", true],
    ["0.1.1", "0.1.0", false],
    ["0.3.0", ">=0.2.0 <0.4.0", true],
    ["0.4.0", ">=0.2.0 <0.4.0", false],
    ["0.2.0", ">0.2.0", false],
    ["0.2.0", "<=0.2.0", true],
  ])("%s in %s is %s", (version, range, expected) => {
    expect(satisfies(version, range)).toBe(expected);
  });

  it("throws on what it can't read, so nothing malformed counts as compatible", () => {
    expect(() => satisfies("0.1.0", "~0.1.0")).toThrow('"~0.1.0" isn\'t a version range.');
    expect(() => satisfies("0.1.0", "^0.1")).toThrow("isn't a version range");
    expect(() => satisfies("latest", "^0.1.0")).toThrow('"latest" isn\'t a version.');
  });
});

describe("isOlder", () => {
  it("compares versions by number, and calls nothing it can't read older", () => {
    expect(isOlder("0.9.0", "0.10.0")).toBe(true);
    expect(isOlder("0.10.0", "0.9.0")).toBe(false);
    expect(isOlder("1.0.0", "1.0.0")).toBe(false);
    expect(isOlder("latest", "1.0.0")).toBe(false);
  });
});
