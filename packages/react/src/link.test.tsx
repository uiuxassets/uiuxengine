import "../styles.css";
import { IconArrowRight } from "@uiuxicons/react/icons/arrow-right";
import axe from "axe-core";
import { afterEach, describe, expect, it, vi } from "vitest";
import { userEvent } from "vitest/browser";
import { render } from "vitest-browser-react";
import { Link } from "./link.tsx";

afterEach(() => {
  vi.restoreAllMocks();
});

const line = (element: Element | null | undefined) =>
  element ? getComputedStyle(element).textDecorationLine : "";

describe("Link", () => {
  it("renders a native link in the link color, without an underline at rest", async () => {
    const screen = await render(<Link href="/docs/" label="Read the docs" />);
    const link = screen.getByRole("link", { name: "Read the docs" });
    await expect.element(link).toHaveAttribute("href", "/docs/");
    await expect.element(link).toHaveClass("uiux-link");
    // An earlier test can leave the pointer where the link renders, which would hover it.
    await userEvent.unhover(link);
    const element = link.element();
    await expect.poll(() => line(element.querySelector('[data-uiux-part="label"]'))).toBe("none");
    expect(getComputedStyle(element).paddingInlineStart).toBe("0px");
    const results = await axe.run(screen.container);
    expect(results.violations).toEqual([]);
    await screen.unmount();
  });

  it("underlines an inline link and flows it with the sentence's font", async () => {
    const screen = await render(
      <p style={{ font: "italic 19px serif" }}>
        See the <Link href="/notes/" inline label="release notes" trailingIcon={IconArrowRight} />{" "}
        for details.
      </p>,
    );
    const link = screen.getByRole("link", { name: "release notes" }).element();
    const label = link.querySelector('[data-uiux-part="label"]');
    expect(link.hasAttribute("data-uiux-inline")).toBe(true);
    expect(getComputedStyle(link).display).toBe("inline");
    expect(line(label)).toBe("underline");
    expect(line(link)).toBe("none");
    if (!label) throw new Error("Expected a label");
    expect(getComputedStyle(label).fontSize).toBe("19px");
    expect(getComputedStyle(label).fontStyle).toBe("italic");
    expect(link.querySelector("svg")).toBeNull();
    await screen.unmount();
  });

  it("shows a trailing icon on a link on its own", async () => {
    const screen = await render(
      <Link href="/all/" label="View all" trailingIcon={IconArrowRight} />,
    );
    const link = screen.getByRole("link", { name: "View all" }).element();
    expect(link.querySelector("svg")).not.toBeNull();
    const results = await axe.run(screen.container);
    expect(results.violations).toEqual([]);
    await screen.unmount();
  });

  it("takes its label from its children", async () => {
    const screen = await render(
      <Link href="/guide/">
        the <strong>guide</strong>
      </Link>,
    );
    await expect.element(screen.getByRole("link", { name: "the guide" })).toBeVisible();
    await screen.unmount();
  });

  it("reports a link without an href in development", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const screen = await render(<Link label="Nowhere" />);
    expect(screen.container.querySelector("a")?.hasAttribute("href")).toBe(false);
    expect(error).toHaveBeenCalledWith(expect.stringContaining("<Link> href"));
    await screen.unmount();
  });
});
