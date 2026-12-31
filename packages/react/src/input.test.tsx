import "../styles.css";
import axe from "axe-core";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { commands, userEvent } from "vitest/browser";
import { render } from "vitest-browser-react";
import { IconCatalogProvider } from "./icons.tsx";
import { Input, type InputProps } from "./input.tsx";

afterEach(() => {
  vi.restoreAllMocks();
});

async function renderInput(props: Partial<InputProps> = {}) {
  const screen = await render(
    <div data-uiux-color-mode="light" style={{ padding: 40 }}>
      <Input accessibleLabel="Email" {...props} />
    </div>,
  );
  const textbox = screen.getByRole("textbox", { name: "Email" });
  const element = textbox.element() as HTMLInputElement;
  const root = element.closest<HTMLElement>(".uiux-input");
  if (!root) throw new Error("Input didn't render");
  return { screen, textbox, element, root };
}

/** Writes text the way an input method does, so React's value tracking sees it. */
function setText(element: HTMLInputElement, text: string) {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set?.call(element, text);
}

function compose(element: HTMLInputElement, steps: readonly string[]) {
  element.dispatchEvent(new CompositionEvent("compositionstart", { bubbles: true, data: "" }));
  for (const text of steps) {
    setText(element, text);
    element.dispatchEvent(
      new InputEvent("input", {
        bubbles: true,
        isComposing: true,
        inputType: "insertCompositionText",
      }),
    );
  }
}

function endComposition(element: HTMLInputElement, lastInput: boolean) {
  element.dispatchEvent(new CompositionEvent("compositionend", { bubbles: true }));
  // Chromium and Firefox follow compositionend with an input event; WebKit doesn't.
  if (lastInput) element.dispatchEvent(new InputEvent("input", { bubbles: true }));
}

function Upper() {
  const [value, setValue] = useState("");
  return (
    <Input
      accessibleLabel="Code"
      value={value}
      onValueChange={(payload) => setValue(payload.value.toUpperCase())}
    />
  );
}

describe("Input", () => {
  it("is a native textbox, named, with its props on the input and no axe violations", async () => {
    const screen = await render(
      <Input
        accessibleLabel="Email"
        type="email"
        name="email"
        placeholder="name@example.com"
        autoComplete="email"
        required
        maxLength={40}
        data-testid="email"
      />,
    );
    const element = screen.getByRole("textbox", { name: "Email" }).element() as HTMLInputElement;
    const root = element.closest<HTMLElement>(".uiux-input");
    if (!root) throw new Error("Input didn't render");
    expect(element.tagName).toBe("INPUT");
    expect(element.type).toBe("email");
    expect(element.name).toBe("email");
    expect(element.placeholder).toBe("name@example.com");
    expect(element.getAttribute("autocomplete")).toBe("email");
    expect(element.required).toBe(true);
    expect(element.maxLength).toBe(40);
    expect(element.hasAttribute("role")).toBe(false);
    expect(root.dataset.testid).toBe("email");
    const results = await axe.run(screen.container);
    expect(results.violations.map(({ id }) => id)).toEqual([]);
  });

  it("reports each edit, and commits when a person leaves the field or presses Enter", async () => {
    const onValueChange = vi.fn();
    const onValueCommit = vi.fn();
    const { textbox, element } = await renderInput({ onValueChange, onValueCommit });
    await userEvent.type(textbox, "ab");
    expect(onValueChange.mock.calls).toEqual([[{ value: "a" }], [{ value: "ab" }]]);
    expect(element.value).toBe("ab");
    expect(onValueCommit).not.toHaveBeenCalled();
    await userEvent.keyboard("{Enter}");
    expect(onValueCommit).toHaveBeenLastCalledWith({ value: "ab" });
    await userEvent.type(textbox, "c");
    await userEvent.tab();
    expect(onValueCommit).toHaveBeenLastCalledWith({ value: "abc" });
    expect(onValueCommit).toHaveBeenCalledTimes(2);
  });

  it("takes a number as text, stepped and checked by the browser", async () => {
    const onValueChange = vi.fn();
    const screen = await render(
      <Input
        accessibleLabel="Seats"
        type="number"
        min={0}
        max={10}
        step={2}
        defaultValue="4"
        onValueChange={onValueChange}
      />,
    );
    const field = screen.getByRole("spinbutton", { name: "Seats" });
    const element = field.element() as HTMLInputElement;
    element.focus();
    await userEvent.keyboard("{ArrowUp}");
    expect(onValueChange).toHaveBeenLastCalledWith({ value: "6" });
    await userEvent.fill(field, "12");
    expect(onValueChange).toHaveBeenLastCalledWith({ value: "12" });
    expect(element.validity.rangeOverflow).toBe(true);
  });

  it("shows the host's value when it refuses an edit, and the edit when it accepts", async () => {
    const onValueChange = vi.fn();
    const { screen, textbox, element } = await renderInput({ value: "fixed", onValueChange });
    await userEvent.type(textbox, "x");
    expect(onValueChange).toHaveBeenCalledWith({ value: "fixedx" });
    expect(element.value).toBe("fixed");

    await screen.rerender(<Upper />);
    const code = screen.getByRole("textbox", { name: "Code" });
    await userEvent.type(code, "ab");
    expect((code.element() as HTMLInputElement).value).toBe("AB");
  });

  it("shows null as an empty field", async () => {
    const { element } = await renderInput({ value: null });
    expect(element.value).toBe("");
  });

  for (const lastInput of [true, false]) {
    it(`reports a composition once, when it ends${lastInput ? ", with a last input event" : ""}`, async () => {
      const onValueChange = vi.fn();
      const { element } = await renderInput({ onValueChange });
      element.focus();
      compose(element, ["n", "ni", "日"]);
      await new Promise((resolve) => setTimeout(resolve, 20));
      expect(onValueChange).not.toHaveBeenCalled();
      expect(element.value).toBe("日");
      endComposition(element, lastInput);
      await new Promise((resolve) => setTimeout(resolve, 20));
      expect(onValueChange.mock.calls).toEqual([[{ value: "日" }]]);
      expect(element.value).toBe("日");
    });
  }

  it("holds a host's write until the composition ends", async () => {
    const onValueChange = vi.fn();
    const hosted = (value: string) => (
      <Input accessibleLabel="Email" value={value} onValueChange={onValueChange} />
    );
    const screen = await render(hosted(""));
    const element = screen.getByRole("textbox", { name: "Email" }).element() as HTMLInputElement;
    element.focus();
    compose(element, ["k", "か"]);
    await screen.rerender(hosted("from host"));
    expect(element.value).toBe("か");
    endComposition(element, false);
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(onValueChange.mock.calls).toEqual([[{ value: "か" }]]);
    // The host kept its own value, which shows once the composition is over.
    expect(element.value).toBe("from host");
  });

  it("returns to its first value when its form resets, and reports it", async () => {
    const onValueChange = vi.fn();
    const screen = await render(
      <form>
        <Input accessibleLabel="Email" defaultValue="a@example.com" onValueChange={onValueChange} />
        <button type="reset">Reset</button>
      </form>,
    );
    const textbox = screen.getByRole("textbox", { name: "Email" });
    const element = textbox.element() as HTMLInputElement;
    await userEvent.type(textbox, "x");
    expect(element.value).toBe("a@example.comx");
    await screen.getByRole("button", { name: "Reset" }).click();
    await expect.poll(() => element.value).toBe("a@example.com");
    expect(onValueChange).toHaveBeenLastCalledWith({ value: "a@example.com" });
  });

  it("leaves invalid to the host, while native constraints still block a submit", async () => {
    const onSubmit = vi.fn((event: SubmitEvent) => event.preventDefault());
    const screen = await render(
      <form onSubmit={(event) => onSubmit(event.nativeEvent as SubmitEvent)}>
        <Input accessibleLabel="Email" type="email" required />
        <button type="submit">Send</button>
      </form>,
    );
    const textbox = screen.getByRole("textbox", { name: "Email" });
    const element = textbox.element() as HTMLInputElement;
    const root = element.closest<HTMLElement>(".uiux-input");
    await screen.getByRole("button", { name: "Send" }).click();
    expect(onSubmit).not.toHaveBeenCalled();
    expect(element.validity.valueMissing).toBe(true);
    expect(root?.hasAttribute("data-uiux-invalid")).toBe(false);
    expect(element.hasAttribute("aria-invalid")).toBe(false);

    await screen.rerender(
      <form onSubmit={(event) => onSubmit(event.nativeEvent as SubmitEvent)}>
        <Input accessibleLabel="Email" type="email" required invalid />
        <button type="submit">Send</button>
      </form>,
    );
    expect(root?.hasAttribute("data-uiux-invalid")).toBe(true);
    expect(element.getAttribute("aria-invalid")).toBe("true");
    expect(element.validationMessage).not.toBe("");
  });

  it("looks disabled in a disabled fieldset, and enables again with it", async () => {
    const inFieldset = (disabled: boolean) => (
      <fieldset disabled={disabled}>
        <legend>Contact</legend>
        <Input accessibleLabel="Email" />
      </fieldset>
    );
    const screen = await render(inFieldset(true));
    const element = screen.getByRole("textbox", { name: "Email" }).element() as HTMLInputElement;
    const root = element.closest<HTMLElement>(".uiux-input");
    await expect.poll(() => root?.hasAttribute("data-uiux-disabled")).toBe(true);
    expect(element.hasAttribute("disabled")).toBe(false);
    expect(element.matches(":disabled")).toBe(true);
    await screen.rerender(inFieldset(false));
    await expect.poll(() => root?.hasAttribute("data-uiux-disabled")).toBe(false);
  });

  it("focuses the text when a person presses its icon", async () => {
    const screen = await render(
      <IconCatalogProvider
        resolve={(ref) => <svg data-icon={ref.id} viewBox="0 0 16 16" aria-hidden="true" />}
      >
        <Input accessibleLabel="Email" icon="envelope" />
      </IconCatalogProvider>,
    );
    const element = screen.getByRole("textbox", { name: "Email" }).element() as HTMLInputElement;
    const icon = element
      .closest(".uiux-input")
      ?.querySelector<HTMLElement>('[data-uiux-part="icon"]');
    if (!icon) throw new Error("No icon");
    await userEvent.click(icon);
    expect(document.activeElement).toBe(element);
  });

  it("draws its boundary in forced colors, dashed when invalid", async () => {
    await commands.emulateMedia({ forcedColors: "active" });
    try {
      const { screen, root } = await renderInput();
      expect(getComputedStyle(root).borderTopStyle).toBe("solid");
      await screen.rerender(
        <div data-uiux-color-mode="light" style={{ padding: 40 }}>
          <Input accessibleLabel="Email" invalid />
        </div>,
      );
      expect(getComputedStyle(root).borderTopStyle).toBe("dashed");
    } finally {
      await commands.emulateMedia({ forcedColors: null });
    }
  });

  it("warns in development when nothing names it", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    await render(<Input />);
    expect(error).toHaveBeenCalledWith(expect.stringContaining("<Input> has no accessible name"));
    error.mockClear();
    await render(
      <>
        <label htmlFor="named">Named</label>
        <Input id="named" />
      </>,
    );
    expect(error).not.toHaveBeenCalled();
  });
});
