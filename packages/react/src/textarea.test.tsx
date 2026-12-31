import "../styles.css";
import axe from "axe-core";
import { afterEach, describe, expect, it, vi } from "vitest";
import { userEvent } from "vitest/browser";
import { render } from "vitest-browser-react";
import { Button } from "./button.tsx";
import { Field } from "./field.tsx";
import { Textarea } from "./textarea.tsx";

afterEach(() => {
  vi.restoreAllMocks();
});

describe("Textarea", () => {
  it("keeps line breaks, reports each edit, and commits when a person leaves it", async () => {
    const onValueChange = vi.fn();
    const onValueCommit = vi.fn();
    const screen = await render(
      <Textarea accessibleLabel="Notes" {...{ onValueChange, onValueCommit }} />,
    );
    const textbox = screen.getByRole("textbox", { name: "Notes" });
    await userEvent.type(textbox, "a{Enter}b");
    expect(onValueChange.mock.calls.map(([payload]) => payload.value)).toEqual([
      "a",
      "a\n",
      "a\nb",
    ]);
    expect(onValueCommit).not.toHaveBeenCalled();
    await userEvent.tab();
    expect(onValueCommit.mock.calls).toEqual([[{ value: "a\nb" }]]);
  });

  it("shows the host's value when it refuses an edit", async () => {
    const onValueChange = vi.fn();
    const screen = await render(
      <Textarea accessibleLabel="Notes" value="fixed" onValueChange={onValueChange} />,
    );
    const textbox = screen.getByRole("textbox", { name: "Notes" });
    const element = textbox.element() as HTMLTextAreaElement;
    element.focus();
    element.setSelectionRange(5, 5);
    await userEvent.keyboard("x");
    expect(onValueChange).toHaveBeenCalledWith({ value: "fixedx" });
    expect((textbox.element() as HTMLTextAreaElement).value).toBe("fixed");
  });

  it("is labelled and described by its Field", async () => {
    const screen = await render(
      <Field label="Notes" description="Markdown works." error="Too long." invalid>
        <Textarea />
      </Field>,
    );
    const textbox = screen.getByRole("textbox", { name: "Notes" });
    await expect.element(textbox).toHaveAccessibleDescription("Markdown works. Too long.");
    await expect.element(textbox).toHaveAttribute("aria-invalid", "true");
    expect((await axe.run(screen.container)).violations.map(({ id }) => id)).toEqual([]);
  });

  it("takes part in a form, and a reset returns its first value", async () => {
    const onValueChange = vi.fn();
    const screen = await render(
      <form>
        <Textarea
          accessibleLabel="Notes"
          name="notes"
          defaultValue="first"
          onValueChange={onValueChange}
        />
        <Button type="reset" label="Reset" />
      </form>,
    );
    const form = screen.container.querySelector("form") as HTMLFormElement;
    await userEvent.fill(screen.getByRole("textbox", { name: "Notes" }), "second");
    expect(new FormData(form).get("notes")).toBe("second");
    await screen.getByRole("button", { name: "Reset" }).click();
    expect(new FormData(form).get("notes")).toBe("first");
    expect(onValueChange).toHaveBeenLastCalledWith({ value: "first" });
  });

  it("is as high as its rows ask, and a person can make it higher only while it's enabled", async () => {
    const screen = await render(
      <>
        <Textarea accessibleLabel="Three" />
        <Textarea accessibleLabel="Eight" rows={8} disabled />
      </>,
    );
    const three = screen.getByRole("textbox", { name: "Three" }).element();
    const eight = screen.getByRole("textbox", { name: "Eight" }).element();
    expect(eight.clientHeight).toBeGreaterThan(three.clientHeight * 2);
    expect(getComputedStyle(three).resize).toBe("vertical");
    expect(getComputedStyle(eight).resize).toBe("none");
  });
});
