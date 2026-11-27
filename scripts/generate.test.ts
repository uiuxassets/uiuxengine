import { describe, expect, it } from "vitest";
import { staleArtifacts } from "./artifacts.ts";

describe("generated files", () => {
  it("match the definitions (run `pnpm generate` if this fails)", () => {
    expect(staleArtifacts()).toEqual([]);
  });
});
