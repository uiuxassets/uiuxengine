import "../styles.css";
import axe from "axe-core";
import { afterEach, describe, expect, it, vi } from "vitest";
import { render } from "vitest-browser-react";
import { CodeBlock, type CodeBlockProps } from "./code-block.tsx";
import { IconCatalogProvider } from "./icons.tsx";

afterEach(() => {
  vi.restoreAllMocks();
});

const code = "const answer = 42;\n  indented();";

const renderCode = (props: Partial<CodeBlockProps> = {}) =>
  render(
    <IconCatalogProvider resolve={() => <svg viewBox="0 0 16 16" aria-hidden="true" />}>
      <div style={{ width: 320 }}>
        <CodeBlock code={code} {...props} />
      </div>
    </IconCatalogProvider>,
  );

describe("CodeBlock", () => {
  it("keeps line breaks, and scrolls long lines inside a named frame that takes focus", async () => {
    const screen = await renderCode({ code: `${"x".repeat(400)}\ny`, accessibleLabel: "Command" });
    const frame = screen.getByRole("group", { name: "Command" }).element() as HTMLElement;
    expect(frame.tagName).toBe("PRE");
    expect(frame.tabIndex).toBe(0);
    expect(frame.scrollWidth).toBeGreaterThan(frame.clientWidth);
    const text = frame.querySelector("code") as HTMLElement;
    const lineHeight = Number.parseFloat(getComputedStyle(text).lineHeight);
    expect(Math.round(text.getBoundingClientRect().height / lineHeight)).toBe(2);
    expect(screen.container.firstElementChild?.scrollWidth).toBe(320);
    expect((await axe.run(screen.container)).violations.map(({ id }) => id)).toEqual([]);
  });

  it("copies the code, not its highlighting, and says so", async () => {
    const write = vi.spyOn(navigator.clipboard, "writeText").mockResolvedValue();
    const screen = await renderCode({ children: <em>highlighted</em> });
    await screen.getByRole("button", { name: "Copy code" }).click();
    expect(write).toHaveBeenCalledWith(code);
    await expect.element(screen.getByRole("status")).toHaveTextContent("Copied");
  });

  it("says when the browser refuses to copy", async () => {
    vi.spyOn(navigator.clipboard, "writeText").mockRejectedValue(new Error("No permission"));
    const screen = await renderCode();
    await screen.getByRole("button", { name: "Copy code" }).click();
    await expect
      .element(screen.getByRole("status"))
      .toHaveTextContent("Couldn't copy. Select the text instead.");
  });

  it("has no button and no status when it can't be copied", async () => {
    const screen = await renderCode({ copyable: false });
    expect(screen.container.querySelector("button, [role=status]")).toBeNull();
  });
});
