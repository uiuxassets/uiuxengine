import "../styles.css";
import { IconArrowRight } from "@uiuxicons/react/icons/arrow-right";
import axe from "axe-core";
import { afterEach, describe, expect, it, vi } from "vitest";
import { render } from "vitest-browser-react";
import { Button } from "./button.tsx";
import { LinkButton } from "./link-button.tsx";

afterEach(() => {
  vi.restoreAllMocks();
});

describe("LinkButton", () => {
  it("renders a native link with the contract defaults", async () => {
    const screen = await render(<LinkButton href="/docs/" label="Read the docs" />);
    const link = screen.getByRole("link", { name: "Read the docs" });
    await expect.element(link).toHaveAttribute("href", "/docs/");
    await expect.element(link).toHaveClass("uiux-link-button");
    await expect.element(link).toHaveAttribute("data-uiux-variant", "secondary");
    await expect.element(link).toHaveAttribute("data-uiux-size", "md");
    const results = await axe.run(screen.container);
    expect(results.violations).toEqual([]);
    await screen.unmount();
  });

  it("looks like a Button of the same variant and size", async () => {
    for (const variant of ["primary", "secondary", "ghost", "danger"] as const) {
      const screen = await render(
        // The pointer may rest where an earlier test left it, and hover one of the two.
        <div style={{ pointerEvents: "none" }}>
          <LinkButton href="/" label="Get started" variant={variant} size="lg" />
          <Button label="Get started" variant={variant} size="lg" />
        </div>,
      );
      const link = screen.container.querySelector("a");
      const button = screen.container.querySelector("button");
      if (!link || !button) throw new Error("Expected a link and a button");
      for (const property of [
        "height",
        "width",
        "background-color",
        "color",
        "border-radius",
        "box-shadow",
        "padding-inline-start",
        "font-weight",
        "text-decoration-line",
      ]) {
        expect(getComputedStyle(link).getPropertyValue(property), `${variant} ${property}`).toBe(
          getComputedStyle(button).getPropertyValue(property),
        );
      }
      await screen.unmount();
    }
  });

  it("names an icon-only link by its accessible label", async () => {
    const screen = await render(
      <LinkButton href="/next/" accessibleLabel="Next guide" icon={IconArrowRight} />,
    );
    await expect.element(screen.getByRole("link", { name: "Next guide" })).toBeVisible();
    const results = await axe.run(screen.container);
    expect(results.violations).toEqual([]);
    await screen.unmount();
  });

  it("reports a link without an href in development", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const screen = await render(<LinkButton label="Nowhere" />);
    expect(screen.container.querySelector("a")?.hasAttribute("href")).toBe(false);
    expect(error).toHaveBeenCalledWith(expect.stringContaining("<LinkButton> href"));
    await screen.unmount();
  });
});
