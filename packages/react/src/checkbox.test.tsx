import "../styles.css";
import axe from "axe-core";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { commands, server, userEvent } from "vitest/browser";
import { render } from "vitest-browser-react";
import { Checkbox, type CheckboxProps } from "./checkbox.tsx";
import { Field } from "./field.tsx";
import { IconCatalogProvider } from "./icons.tsx";

afterEach(() => {
  vi.restoreAllMocks();
});

async function renderCheckbox(props: Partial<CheckboxProps> = {}) {
  const screen = await render(
    <IconCatalogProvider
      resolve={(ref) => <svg data-icon={ref.id} viewBox="0 0 16 16" aria-hidden="true" />}
    >
      <div data-uiux-color-mode="light" style={{ padding: 40 }}>
        <Checkbox label="Remember me" {...props} />
      </div>
    </IconCatalogProvider>,
  );
  const checkbox = screen.getByRole("checkbox", { name: "Remember me" });
  const element = checkbox.element() as HTMLInputElement;
  const root = element.closest<HTMLElement>(".uiux-checkbox");
  if (!root) throw new Error("Checkbox didn't render");
  return { screen, checkbox, element, root };
}

function describedBy(element: Element): string[] {
  return (element.getAttribute("aria-describedby") ?? "")
    .split(" ")
    .filter(Boolean)
    .map((id) => document.getElementById(id)?.textContent ?? `#${id}`);
}

function Accepting() {
  const [checked, setChecked] = useState(false);
  return (
    <Checkbox
      label="Accepted"
      checked={checked}
      onCheckedChange={(payload) => setChecked(payload.checked)}
    />
  );
}

function Agreement({ onSubmit }: { onSubmit: (data: FormData) => void }) {
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit(new FormData(event.currentTarget));
      }}
    >
      <Checkbox label="Send me updates" name="updates" />
      <Checkbox label="Share usage data" name="usage" value="yes" defaultChecked />
      <button type="submit">Send</button>
    </form>
  );
}

describe("Checkbox", () => {
  it("is a native checkbox inside a label, with native checked state and no axe violations", async () => {
    const { screen, element, root } = await renderCheckbox({ name: "remember" });
    expect(root.tagName).toBe("LABEL");
    expect(element.tagName).toBe("INPUT");
    expect(element.type).toBe("checkbox");
    expect(element.hasAttribute("role")).toBe(false);
    expect(element.hasAttribute("aria-checked")).toBe(false);
    expect(element.parentElement?.dataset.uiuxPart).toBe("box");
    expect(element.parentElement?.lastElementChild).toBe(element);
    const results = await axe.run(screen.container);
    expect(results.violations.map(({ id }) => id)).toEqual([]);
  });

  it("covers the box with its input, so a press on the box toggles it", async () => {
    const { element, root } = await renderCheckbox();
    const box = root.querySelector<HTMLElement>('[data-uiux-part="box"]');
    if (!box) throw new Error("No box");
    expect(element.getBoundingClientRect().toJSON()).toEqual(box.getBoundingClientRect().toJSON());
    expect(getComputedStyle(element).opacity).toBe("0");
    await userEvent.click(box);
    expect(element.checked).toBe(true);
  });

  it("toggles when a person presses its label, and reports each change", async () => {
    const onCheckedChange = vi.fn();
    const { screen, element, root } = await renderCheckbox({ onCheckedChange });
    await screen.getByText("Remember me").click();
    expect(element.checked).toBe(true);
    expect(root.hasAttribute("data-uiux-checked")).toBe(true);
    await screen.getByText("Remember me").click();
    expect(element.checked).toBe(false);
    expect(root.hasAttribute("data-uiux-checked")).toBe(false);
    expect(onCheckedChange.mock.calls).toEqual([[{ checked: true }], [{ checked: false }]]);
  });

  it("toggles with Space", async () => {
    const { element } = await renderCheckbox();
    element.focus();
    await userEvent.keyboard(" ");
    expect(element.checked).toBe(true);
    await userEvent.keyboard(" ");
    expect(element.checked).toBe(false);
  });

  // WebKit on macOS moves Tab to checkboxes only when the system's "Press Tab to highlight each item" is on.
  it.skipIf(server.browser === "webkit")("is one Tab stop, which Space doesn't move", async () => {
    const screen = await render(
      <div>
        <Checkbox label="First" />
        <Checkbox label="Second" />
      </div>,
    );
    const first = screen.getByRole("checkbox", { name: "First" }).element() as HTMLInputElement;
    const second = screen.getByRole("checkbox", { name: "Second" }).element() as HTMLInputElement;
    await userEvent.tab();
    expect(document.activeElement).toBe(first);
    await userEvent.keyboard(" ");
    expect(document.activeElement).toBe(first);
    await userEvent.tab();
    expect(document.activeElement).toBe(second);
    expect(second.checked).toBe(false);
  });

  it("shows the host's state when it refuses a change, and the change when it accepts", async () => {
    const onCheckedChange = vi.fn();
    const { screen, element } = await renderCheckbox({ checked: false, onCheckedChange });
    await screen.getByText("Remember me").click();
    expect(onCheckedChange).toHaveBeenCalledWith({ checked: true });
    await expect.poll(() => element.checked).toBe(false);

    await screen.rerender(<Accepting />);
    const accepted = screen.getByRole("checkbox", { name: "Accepted" });
    await accepted.click();
    expect((accepted.element() as HTMLInputElement).checked).toBe(true);
  });

  it("submits its value only when checked, as a native checkbox does", async () => {
    const onSubmit = vi.fn();
    const screen = await render(<Agreement onSubmit={onSubmit} />);
    await screen.getByRole("button", { name: "Send" }).click();
    let data = onSubmit.mock.lastCall?.[0] as FormData;
    expect(data.get("updates")).toBeNull();
    expect(data.get("usage")).toBe("yes");

    await screen.getByRole("checkbox", { name: "Send me updates" }).click();
    await screen.getByRole("checkbox", { name: "Share usage data" }).click();
    await screen.getByRole("button", { name: "Send" }).click();
    data = onSubmit.mock.lastCall?.[0] as FormData;
    expect(data.get("updates")).toBe("on");
    expect(data.get("usage")).toBeNull();
  });

  it("blocks a submit while required and unchecked, and focuses itself", async () => {
    const onSubmit = vi.fn((event: SubmitEvent) => event.preventDefault());
    const screen = await render(
      <form onSubmit={(event) => onSubmit(event.nativeEvent as SubmitEvent)}>
        <Checkbox label="I agree" name="terms" required />
        <button type="submit">Send</button>
      </form>,
    );
    const checkbox = screen.getByRole("checkbox", { name: "I agree" });
    const element = checkbox.element() as HTMLInputElement;
    await screen.getByRole("button", { name: "Send" }).click();
    expect(onSubmit).not.toHaveBeenCalled();
    expect(element.validity.valueMissing).toBe(true);
    expect(document.activeElement).toBe(element);
    // A required checkbox isn't invalid until the host says so.
    expect(element.closest(".uiux-checkbox")?.hasAttribute("data-uiux-invalid")).toBe(false);
    expect(element.hasAttribute("aria-invalid")).toBe(false);

    await checkbox.click();
    await screen.getByRole("button", { name: "Send" }).click();
    expect(onSubmit).toHaveBeenCalledOnce();
  });

  it("marks itself invalid only when the host says so", async () => {
    const { element, root } = await renderCheckbox({ invalid: true });
    expect(root.hasAttribute("data-uiux-invalid")).toBe(true);
    expect(element.getAttribute("aria-invalid")).toBe("true");
  });

  it("is disabled natively, and a press on its label does nothing", async () => {
    const onCheckedChange = vi.fn();
    const { screen, element, root } = await renderCheckbox({ disabled: true, onCheckedChange });
    expect(element.disabled).toBe(true);
    expect(root.hasAttribute("data-uiux-disabled")).toBe(true);
    await screen.getByText("Remember me").click({ force: true });
    expect(element.checked).toBe(false);
    expect(onCheckedChange).not.toHaveBeenCalled();
  });

  it("looks disabled in a disabled fieldset, submits nothing, and enables again with it", async () => {
    const onSubmit = vi.fn();
    const inFieldset = (disabled: boolean) => (
      <form
        onSubmit={(event) => {
          event.preventDefault();
          onSubmit(new FormData(event.currentTarget));
        }}
      >
        <fieldset disabled={disabled}>
          <legend>Preferences</legend>
          <Checkbox label="Send me updates" name="updates" defaultChecked />
        </fieldset>
        <button type="submit">Send</button>
      </form>
    );
    const screen = await render(inFieldset(true));
    const element = screen.getByRole("checkbox", { name: "Send me updates" }).element();
    const root = element.closest<HTMLElement>(".uiux-checkbox");
    await expect.poll(() => root?.hasAttribute("data-uiux-disabled")).toBe(true);
    expect(element.hasAttribute("disabled")).toBe(false);
    expect(element.matches(":disabled")).toBe(true);
    await screen.getByRole("button", { name: "Send" }).click();
    expect((onSubmit.mock.lastCall?.[0] as FormData | undefined)?.get("updates")).toBeNull();

    await screen.rerender(inFieldset(false));
    await expect.poll(() => root?.hasAttribute("data-uiux-disabled")).toBe(false);
  });

  it("returns to its first state when its form resets, and reports it", async () => {
    const onCheckedChange = vi.fn();
    const screen = await render(
      <form>
        <Checkbox label="Send me updates" defaultChecked onCheckedChange={onCheckedChange} />
        <button type="reset">Reset</button>
      </form>,
    );
    const checkbox = screen.getByRole("checkbox", { name: "Send me updates" });
    const element = checkbox.element() as HTMLInputElement;
    await checkbox.click();
    expect(element.checked).toBe(false);
    await screen.getByRole("button", { name: "Reset" }).click();
    await expect.poll(() => element.checked).toBe(true);
    expect(element.closest(".uiux-checkbox")?.hasAttribute("data-uiux-checked")).toBe(true);
    expect(onCheckedChange).toHaveBeenLastCalledWith({ checked: true });
  });

  it("asks its host on a form reset, and keeps showing the host's state when it refuses", async () => {
    const onCheckedChange = vi.fn();
    const screen = await render(
      <form>
        <Checkbox label="Send me updates" checked onCheckedChange={onCheckedChange} />
        <button type="reset">Reset</button>
      </form>,
    );
    const element = screen
      .getByRole("checkbox", { name: "Send me updates" })
      .element() as HTMLInputElement;
    await screen.getByRole("button", { name: "Reset" }).click();
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(element.checked).toBe(true);
    expect(element.closest(".uiux-checkbox")?.hasAttribute("data-uiux-checked")).toBe(true);
  });

  it("is named by its accessible label when it shows none", async () => {
    const screen = await render(<Checkbox accessibleLabel="Select row" />);
    const element = screen.getByRole("checkbox", { name: "Select row" }).element();
    expect(element.closest(".uiux-checkbox")?.querySelector('[data-uiux-part="label"]')).toBeNull();
  });

  it("shows its check only while checked", async () => {
    const { screen, root } = await renderCheckbox();
    const check = root.querySelector<HTMLElement>('[data-uiux-part="check"]');
    if (!check) throw new Error("No check");
    expect(check.querySelector('[data-icon="check"]')).not.toBeNull();
    expect(getComputedStyle(check).visibility).toBe("hidden");
    await screen.getByText("Remember me").click();
    expect(getComputedStyle(check).visibility).toBe("visible");
  });

  it("draws its box in forced colors, dashed when invalid", async () => {
    await commands.emulateMedia({ forcedColors: "active" });
    try {
      const { root } = await renderCheckbox({ invalid: true });
      const box = root.querySelector<HTMLElement>('[data-uiux-part="box"]');
      expect(box && getComputedStyle(box).borderTopStyle).toBe("dashed");
    } finally {
      await commands.emulateMedia({ forcedColors: null });
    }
  });

  it("warns in development when nothing names it", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    await render(<Checkbox />);
    expect(error).toHaveBeenCalledWith(
      expect.stringContaining("<Checkbox> has no accessible name"),
    );
  });
});

describe("Checkbox in a Field", () => {
  it("is named by the Field's label and described by its own, then the Field's description", async () => {
    const screen = await render(
      <div data-uiux-color-mode="light">
        <Field label="Notifications" description="You can change this later.">
          <Checkbox label="Email me about new releases" />
        </Field>
      </div>,
    );
    const checkbox = screen.getByRole("checkbox", { name: "Notifications" });
    const element = checkbox.element();
    expect(describedBy(element)).toEqual([
      "Email me about new releases",
      "You can change this later.",
    ]);
    expect(element.closest(".uiux-field")?.querySelector("label[for]")).toBeNull();
    const results = await axe.run(screen.container);
    expect(results.violations.map(({ id }) => id)).toEqual([]);
  });

  it("toggles when a person presses its own label, and not the Field's", async () => {
    const screen = await render(
      <Field label="Notifications">
        <Checkbox label="Email me about new releases" />
      </Field>,
    );
    const element = screen
      .getByRole("checkbox", { name: "Notifications" })
      .element() as HTMLInputElement;
    expect([...(element.labels ?? [])].map((label) => label.textContent)).toEqual([
      "Email me about new releases",
    ]);
    await screen.getByText("Email me about new releases").click();
    expect(element.checked).toBe(true);
    await screen.getByText("Notifications").click();
    expect(element.checked).toBe(true);
  });

  it("takes invalid and the error from its Field", async () => {
    const screen = await render(
      <Field label="Terms" error="Accept the terms to continue." invalid>
        <Checkbox label="I agree" />
      </Field>,
    );
    const element = screen.getByRole("checkbox", { name: "Terms" }).element();
    const results = await axe.run(screen.container);
    expect(results.violations.map(({ id }) => id)).toEqual([]);
    expect(element.getAttribute("aria-invalid")).toBe("true");
    expect(element.closest(".uiux-checkbox")?.hasAttribute("data-uiux-invalid")).toBe(true);
    expect(describedBy(element)).toEqual(["I agree", "Accept the terms to continue."]);
  });

  it("is named by the Field alone when it shows no label of its own", async () => {
    const screen = await render(
      <Field label="Remember me">
        <Checkbox />
      </Field>,
    );
    const element = screen.getByRole("checkbox", { name: "Remember me" }).element();
    expect(element.hasAttribute("aria-describedby")).toBe(false);
  });
});
