import "../styles.css";
import { IconEnvelope } from "@uiuxicons/react/icons/envelope";
import { describe, expect, it } from "vitest";
import { render } from "vitest-browser-react";
import { Button } from "./button.tsx";
import { Input } from "./input.tsx";
import { LinkButton } from "./link-button.tsx";
import { Option } from "./option.tsx";
import { Segment } from "./segment.tsx";
import { SegmentedControl } from "./segmented-control.tsx";
import { Select } from "./select.tsx";
import { Textarea } from "./textarea.tsx";

const densities = ["compact", "standard", "comfortable"] as const;
const sizes = ["sm", "md", "lg"] as const;

const heightOf = (element: Element) => element.getBoundingClientRect().height;

/** One control of each kind in a row, as a toolbar or a form would place them. */
async function row(density: string, size: (typeof sizes)[number]) {
  const screen = await render(
    <div data-uiux-density={density} style={{ display: "flex", alignItems: "flex-start" }}>
      <Button size={size} label="Run" />
      <LinkButton size={size} label="Docs" href="/docs/" />
      <Input size={size} accessibleLabel="Email" icon={IconEnvelope} />
      <Select size={size} accessibleLabel="Fruit">
        <Option value="apple" label="Apple" />
      </Select>
      <SegmentedControl size={size} accessibleLabel="View" defaultValue="list">
        <Segment value="list" label="List" />
        <Segment value="grid" label="Grid" />
      </SegmentedControl>
      <Textarea size={size} accessibleLabel="Notes" />
    </div>,
  );
  const part = (selector: string) => {
    const element = screen.container.querySelector<HTMLElement>(selector);
    if (!element) throw new Error(`No ${selector}`);
    return element;
  };
  return { screen, part };
}

describe("controls of one size", () => {
  it("are equally high in every density", async () => {
    const heights: Record<string, number[]> = {};
    for (const density of densities) {
      for (const size of sizes) {
        const { screen, part } = await row(density, size);
        const found = [
          ".uiux-button",
          ".uiux-link-button",
          ".uiux-input",
          '.uiux-select > [data-uiux-part="trigger"]',
          ".uiux-segmented-control",
        ].map((selector) => heightOf(part(selector)));
        expect(new Set(found).size, `${size} in ${density}: ${found.join(", ")}`).toBe(1);
        heights[density] = [...(heights[density] ?? []), found[0] ?? 0];
        await screen.unmount();
      }
    }
    expect(heights).toEqual({
      compact: [20, 24, 28],
      standard: [24, 28, 32],
      comfortable: [28, 32, 36],
    });
  });

  it("fit their text, in the same size for what a person types and what they choose", async () => {
    for (const density of densities) {
      for (const size of sizes) {
        const { screen, part } = await row(density, size);
        const name = `${size} in ${density}`;
        const label = part('.uiux-button > [data-uiux-part="label"]');
        const fontSize = getComputedStyle(label).fontSize;
        for (const selector of [
          '.uiux-input > [data-uiux-part="input"]',
          '.uiux-select [data-uiux-part="value"]',
          '.uiux-segment > [data-uiux-part="label"]',
          '.uiux-textarea > [data-uiux-part="textarea"]',
        ]) {
          expect(getComputedStyle(part(selector)).fontSize, `${selector}, ${name}`).toBe(fontSize);
        }
        // A segment fills the track but for its inset, and its text fits in it.
        const segment = part(".uiux-segment");
        expect(heightOf(segment), name).toBe(heightOf(part(".uiux-segmented-control")) - 4);
        expect(segment.scrollHeight, name).toBeLessThanOrEqual(segment.clientHeight);
        await screen.unmount();
      }
    }
  });

  it("has about three lines in a textarea that sets no rows", async () => {
    for (const density of densities) {
      for (const size of sizes) {
        const { screen, part } = await row(density, size);
        const style = getComputedStyle(part('.uiux-textarea > [data-uiux-part="textarea"]'));
        const padding = Number.parseFloat(getComputedStyle(part(".uiux-textarea")).paddingTop) * 2;
        const lines =
          (heightOf(part(".uiux-textarea")) - padding) / Number.parseFloat(style.lineHeight);
        expect(lines, `${size} in ${density}`).toBeGreaterThanOrEqual(2);
        expect(lines, `${size} in ${density}`).toBeLessThan(4);
        await screen.unmount();
      }
    }
  });
});
