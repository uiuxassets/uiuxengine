import "@uiuxengine/react/styles.css";
import { previewCases } from "@uiuxengine/core";
import { emitCSS } from "@uiuxengine/core/css";
import { Button, IconCatalogProvider } from "@uiuxengine/react";
import { collections } from "@uiuxengine/tokens";
import axe from "axe-core";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { render } from "vitest-browser-react";
import { emptyStateContract } from "./empty-state.contract.ts";
import { emptyStateDesign } from "./empty-state.design.ts";
import { EmptyState } from "./empty-state.tsx";

const style = document.createElement("style");
beforeAll(() => {
  style.textContent = emitCSS(emptyStateContract, emptyStateDesign, collections);
  document.head.append(style);
});
afterAll(() => style.remove());

const icons = (ref: { id: string }) => <svg data-icon={ref.id} aria-hidden="true" />;

/** The block's own parts, without the parts of the Button in its action slot. */
function parts(root: Element): string[] {
  return [...root.querySelectorAll<HTMLElement>("[data-uiux-part]")]
    .filter((part) => !part.closest(".uiux-button"))
    .map((part) => part.dataset.uiuxPart ?? "");
}

describe("EmptyState", () => {
  it("renders every preview case with the parts its definition shows, with no axe violations", async () => {
    const cases = previewCases(emptyStateContract, emptyStateDesign);
    const screen = await render(
      <IconCatalogProvider resolve={icons}>
        <div data-uiux-color-mode="light">
          {cases.map((preview, index) => (
            <div key={index} data-case={index}>
              <EmptyState
                {...(preview.props as { title: string })}
                action={<Button variant="primary" label="Create report" />}
              />
            </div>
          ))}
        </div>
      </IconCatalogProvider>,
    );
    cases.forEach((preview, index) => {
      const root = screen.container.querySelector(`[data-case="${index}"] > *`);
      if (!root) throw new Error(`Case ${index} rendered nothing`);
      expect(root.classList.contains("uiux-empty-state")).toBe(true);
      expect(root.getAttribute("data-uiux-size")).toBe(String(preview.props.size ?? "md"));
      expect(parts(root)).toEqual(["icon", "text", "title", "description", "action"]);
    });
    const results = await axe.run(screen.container, {
      runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"] },
    });
    expect(results.violations.map(({ id }) => id)).toEqual([]);
  });

  it("leaves out the parts whose props are absent", async () => {
    const screen = await render(<EmptyState title="No reports yet" />);
    const root = screen.container.querySelector(".uiux-empty-state");
    expect(root && parts(root)).toEqual(["text", "title"]);
  });

  it("wraps a long description at the block's maximum width", async () => {
    const description = Array.from({ length: 40 }, (_, index) => `word${index}`).join(" ");
    const screen = await render(
      <div data-uiux-color-mode="light" style={{ width: 800 }}>
        <EmptyState title="No reports yet" description={description} />
      </div>,
    );
    const root = screen.container.querySelector<HTMLElement>(".uiux-empty-state");
    const text = root?.querySelector<HTMLElement>('[data-uiux-part="description"]');
    if (!root || !text) throw new Error("Nothing rendered");
    expect(root.getBoundingClientRect().width).toBe(400);
    const lineHeight = Number.parseFloat(getComputedStyle(text).lineHeight);
    expect(text.getBoundingClientRect().height).toBeGreaterThan(lineHeight * 2);
    expect(text.scrollWidth).toBe(text.clientWidth);
  });

  it("renders an action given as data with the Engine's Button", async () => {
    const screen = await render(
      <EmptyState
        title="No reports yet"
        action={{ component: "uiux.button", props: { variant: "primary", label: "Create" } }}
      />,
    );
    await expect.element(screen.getByRole("button", { name: "Create" })).toBeVisible();
  });
});
