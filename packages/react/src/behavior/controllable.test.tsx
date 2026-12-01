import { describe, expect, it } from "vitest";
import { render } from "vitest-browser-react";
import { useControllableState } from "./controllable.ts";

/** A text state whose component starts at "all" when the host gives nothing. */
function Query({ value, defaultValue }: { value?: string | null; defaultValue?: string | null }) {
  const state = useControllableState<string | null>({
    name: "Query",
    controlled: value,
    defaultValue,
    fallback: "all",
    onChange: undefined,
  });
  return (
    <output data-initial={String(state.initial)}>
      {state.value === null ? "(empty)" : state.value}
    </output>
  );
}

/** The value a Query shows, and the value a reset would return it to. */
async function query(props: { value?: string | null; defaultValue?: string | null }) {
  const screen = await render(<Query {...props} />);
  const output = screen.container.querySelector("output");
  return { shown: output?.textContent, initial: output?.dataset.initial };
}

describe("a controllable text state", () => {
  it("starts at its fallback when the host gives no value", async () => {
    expect(await query({})).toEqual({ shown: "all", initial: "all" });
  });

  it("shows the empty value when the host controls it with null", async () => {
    expect((await query({ value: null })).shown).toBe("(empty)");
  });

  it("resets to null when the host controlled it with null at first", async () => {
    expect((await query({ value: null })).initial).toBe("null");
  });

  it("starts empty when the host's default is null", async () => {
    expect(await query({ defaultValue: null })).toEqual({ shown: "(empty)", initial: "null" });
  });
});
