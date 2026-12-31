import "../styles.css";
import axe from "axe-core";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { userEvent } from "vitest/browser";
import { render } from "vitest-browser-react";
import { Disclosure, type DisclosureProps } from "./disclosure.tsx";
import { IconCatalogProvider } from "./icons.tsx";

afterEach(() => {
  vi.restoreAllMocks();
});

function Example(props: Partial<DisclosureProps>) {
  return (
    <IconCatalogProvider resolve={() => <svg viewBox="0 0 16 16" aria-hidden="true" />}>
      <Disclosure label="Advanced settings" {...props}>
        <p>Inside</p>
      </Disclosure>
    </IconCatalogProvider>
  );
}

async function renderExample(props: Partial<DisclosureProps> = {}) {
  const screen = await render(<Example {...props} />);
  const details = screen.container.querySelector("details");
  const summary = screen.container.querySelector("summary");
  if (!details || !summary) throw new Error("Disclosure didn't render");
  return { screen, details, summary };
}

const settled = () => new Promise((resolve) => setTimeout(resolve, 50));

describe("Disclosure", () => {
  it("opens and closes by pointer and by keyboard, and reports each once", async () => {
    const onOpenChange = vi.fn();
    const { screen, details, summary } = await renderExample({ onOpenChange });
    expect(details.open).toBe(false);
    await userEvent.click(summary);
    expect(details.open).toBe(true);
    await expect.element(screen.getByText("Inside")).toBeVisible();
    summary.focus();
    await userEvent.keyboard("{Enter}");
    expect(details.open).toBe(false);
    await userEvent.keyboard(" ");
    expect(details.open).toBe(true);
    await settled();
    expect(onOpenChange.mock.calls).toEqual([
      [{ open: true }],
      [{ open: false }],
      [{ open: true }],
    ]);
    expect((await axe.run(screen.container)).violations.map(({ id }) => id)).toEqual([]);
  });

  it("leaves a controlled one to its host", async () => {
    const onOpenChange = vi.fn();
    const { screen, details, summary } = await renderExample({ open: false, onOpenChange });
    await userEvent.click(summary);
    await settled();
    expect(details.open).toBe(false);
    expect(onOpenChange.mock.calls).toEqual([[{ open: true }]]);
    await screen.rerender(<Example open onOpenChange={onOpenChange} />);
    await settled();
    expect(details.open).toBe(true);
    expect(onOpenChange).toHaveBeenCalledTimes(1);
  });

  it("reports what the browser opens, as find in page does, and closes it when refused", async () => {
    const accepted = vi.fn();
    const own = await renderExample({ onOpenChange: accepted });
    own.details.open = true;
    await settled();
    expect(accepted.mock.calls).toEqual([[{ open: true }]]);
    expect(own.details.open).toBe(true);
    await own.screen.unmount();

    const refused = vi.fn();
    const hosted = await renderExample({ open: false, onOpenChange: refused });
    hosted.details.open = true;
    await settled();
    expect(refused.mock.calls).toEqual([[{ open: true }]]);
    expect(hosted.details.open).toBe(false);
  });

  it("stays open when a person opened it before it hydrated", async () => {
    const container = document.createElement("div");
    container.innerHTML = renderToString(<Example />);
    document.body.append(container);
    const details = container.querySelector("details");
    if (!details) throw new Error("Nothing on the server");
    details.open = true;
    vi.spyOn(console, "error").mockImplementation(() => {});
    const root = hydrateRoot(container, <Example />);
    await settled();
    expect(details.open).toBe(true);
    root.unmount();
    container.remove();
  });
});
