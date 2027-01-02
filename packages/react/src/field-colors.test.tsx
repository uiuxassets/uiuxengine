import "../styles.css";
import { contrastRatio, parseHex } from "@uiuxengine/tokens";
import { afterEach, describe, expect, it } from "vitest";
import { commands } from "vitest/browser";
import { render } from "vitest-browser-react";
import { Checkbox } from "./checkbox.tsx";
import { Input } from "./input.tsx";
import { Option } from "./option.tsx";
import { SearchField } from "./search.tsx";
import { Select } from "./select.tsx";
import { Textarea } from "./textarea.tsx";

const MODES = ["light", "dark"] as const;

/** A computed color as hex, from `rgb(…)` anywhere in a value such as a box shadow. */
function hexOf(value: string): string {
  const channels = /rgb\((\d+), (\d+), (\d+)\)/.exec(value)?.slice(1);
  if (!channels) throw new Error(`No opaque color in "${value}".`);
  return `#${channels.map((channel) => Number(channel).toString(16).padStart(2, "0")).join("")}`;
}

async function renderFields(mode: (typeof MODES)[number], state: { invalid?: boolean } = {}) {
  const { container } = await render(
    <div data-uiux-color-mode={mode} style={{ background: "var(--uiux-color-bg-surface)" }}>
      <Input accessibleLabel="Input" {...state} />
      <Textarea accessibleLabel="Textarea" {...state} />
      <SearchField accessibleLabel="Search" />
      <Select accessibleLabel="Select" {...state}>
        <Option value="a" label="A" />
      </Select>
      <Checkbox label="Checkbox" />
    </div>,
  );
  const look = (selector: string) => {
    const element = container.querySelector(selector);
    if (!element) throw new Error(`No ${selector}.`);
    const { backgroundColor, boxShadow } = getComputedStyle(element);
    return { fill: hexOf(backgroundColor), border: hexOf(boxShadow) };
  };
  const surface = hexOf(getComputedStyle(container.firstElementChild as Element).backgroundColor);
  const ratio = (color: string) => contrastRatio(parseHex(color), parseHex(surface));
  return {
    surface,
    ratio,
    typed: [".uiux-input", ".uiux-textarea", ".uiux-search-field"].map(look),
    select: look('.uiux-select > [data-uiux-part="trigger"]'),
    box: look('.uiux-checkbox > [data-uiux-part="box"]'),
  };
}

describe("field colors (ADR 0073)", () => {
  afterEach(() => commands.emulateMedia({ contrast: null, reducedMotion: null }));

  it.each(MODES)(
    "are darker than the surface to type into in %s, and a select never is",
    async (mode) => {
      const { surface, typed, select, box } = await renderFields(mode);
      const light = (color: string) => contrastRatio(parseHex(color), parseHex("#000000"));
      for (const { fill } of [...typed, box]) expect(light(fill)).toBeLessThan(light(surface));
      expect(light(select.fill)).toBeGreaterThanOrEqual(light(surface));
      expect(new Set([...typed, select].map(({ border }) => border)).size).toBe(1);
    },
  );

  // Both modes in one test, and last: Playwright's Firefox applies the styles of an emulated contrast
  // only once another feature changes too, and may keep them for a while after the reset.
  it("have a soft border, and one of 3:1 for people who ask for more contrast", async () => {
    for (const mode of MODES) {
      const { ratio, typed, select, box } = await renderFields(mode);
      for (const { border } of [...typed, select]) expect(ratio(border), mode).toBeLessThan(3);
      expect(ratio(box.border), mode).toBeGreaterThanOrEqual(3);
    }

    await commands.emulateMedia({ contrast: "more", reducedMotion: "reduce" });
    for (const mode of MODES) {
      const { ratio, typed, select, box } = await renderFields(mode);
      for (const { border } of [...typed, select, box]) {
        expect(ratio(border), mode).toBeGreaterThanOrEqual(3);
      }
      // A state's own border stays.
      const invalid = await renderFields(mode, { invalid: true });
      expect(invalid.typed[0]?.border, mode).not.toBe(typed[0]?.border);
      expect(invalid.select.border, mode).toBe(invalid.typed[0]?.border);
    }
  });
});
