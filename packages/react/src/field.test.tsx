import "../styles.css";
import axe from "axe-core";
import { afterEach, describe, expect, it, vi } from "vitest";
import { userEvent } from "vitest/browser";
import { render } from "vitest-browser-react";
import { Field, type FieldProps } from "./field.tsx";
import { Input } from "./input.tsx";
import { Option } from "./option.tsx";
import { createActionRegistry, SpecRenderer } from "./runtime/index.ts";
import { Select } from "./select.tsx";

afterEach(() => {
  vi.restoreAllMocks();
});

function describedBy(element: Element): string[] {
  return (element.getAttribute("aria-describedby") ?? "")
    .split(" ")
    .filter(Boolean)
    .map((id) => document.getElementById(id)?.textContent ?? `#${id}`);
}

const sizes = ["S", "M", "L"].map((label) => (
  <Option key={label} value={label.toLowerCase()} label={label} />
));

describe("Field", () => {
  it("takes its container's width, down to its min width", async () => {
    const screen = await render(
      <div data-uiux-color-mode="light">
        <div style={{ width: 600 }}>
          <Field label="Email">
            <Input type="email" />
          </Field>
        </div>
        <div style={{ width: 600 }}>
          <Field label="Size">
            <Select>{sizes}</Select>
          </Field>
        </div>
        <div style={{ width: 100 }}>
          <Field label="Code">
            <Input />
          </Field>
        </div>
      </div>,
    );
    const widths = (selector: string) =>
      [...screen.container.querySelectorAll(selector)].map(
        (element) => element.getBoundingClientRect().width,
      );
    expect(widths(".uiux-field")).toEqual([600, 600, 160]);
    expect(widths(".uiux-input")).toEqual([600, 160]);
    expect(widths(".uiux-select")).toEqual([600]);
  });

  it("names its input with a label element, which focuses it, and has no axe violations", async () => {
    const screen = await render(
      <div data-uiux-color-mode="light">
        <Field label="Email" description="We never share it.">
          <Input type="email" />
        </Field>
      </div>,
    );
    const textbox = screen.getByRole("textbox", { name: "Email" });
    const element = textbox.element() as HTMLInputElement;
    const label = screen.getByText("Email").element() as HTMLLabelElement;
    expect(label.tagName).toBe("LABEL");
    expect(label.htmlFor).toBe(element.id);
    expect(label.hasAttribute("role")).toBe(false);
    expect(element.hasAttribute("aria-labelledby")).toBe(false);
    expect(describedBy(element)).toEqual(["We never share it."]);
    await userEvent.click(label);
    expect(document.activeElement).toBe(element);
    const results = await axe.run(screen.container);
    expect(results.violations.map(({ id }) => id)).toEqual([]);
  });

  it("shows its error and marks the control invalid only while invalid", async () => {
    const field = (props: Partial<FieldProps>) => (
      <Field label="Email" description="Work address." error="Enter an email address." {...props}>
        <Input />
      </Field>
    );
    const screen = await render(field({}));
    const element = screen.getByRole("textbox", { name: "Email" }).element() as HTMLInputElement;
    expect(screen.container.textContent).not.toContain("Enter an email address.");
    expect(describedBy(element)).toEqual(["Work address."]);
    expect(element.hasAttribute("aria-invalid")).toBe(false);

    await screen.rerender(field({ invalid: true }));
    expect(describedBy(element)).toEqual(["Work address.", "Enter an email address."]);
    expect(element.getAttribute("aria-invalid")).toBe("true");
    expect(element.closest(".uiux-input")?.hasAttribute("data-uiux-invalid")).toBe(true);
    const results = await axe.run(screen.container);
    expect(results.violations.map(({ id }) => id)).toEqual([]);
  });

  it("keeps the control's own id and relationships first", async () => {
    const screen = await render(
      <>
        <p id="hint">Hint.</p>
        <Field label="Email" description="Work address.">
          <Input id="email" aria-describedby="hint" />
        </Field>
      </>,
    );
    const element = screen.getByRole("textbox", { name: "Email" }).element();
    expect(element.id).toBe("email");
    expect(describedBy(element)).toEqual(["Hint.", "Work address."]);
  });

  it("names a select, describes it and marks it invalid", async () => {
    const screen = await render(
      <div data-uiux-color-mode="light">
        <Field label="Size" description="Sizes run small." error="Choose a size." invalid>
          <Select placeholder="Pick">{sizes}</Select>
        </Field>
      </div>,
    );
    const trigger = screen.getByRole("combobox", { name: "Size" });
    const element = trigger.element();
    expect(describedBy(element)).toEqual(["Sizes run small.", "Choose a size."]);
    expect(element.getAttribute("aria-invalid")).toBe("true");
    const results = await axe.run(screen.container);
    expect(results.violations.map(({ id }) => id)).toEqual([]);
    // The label clicks the trigger, as a label for a button does.
    await userEvent.click(screen.getByText("Size"));
    await expect.element(screen.getByRole("listbox", { name: "Size" })).toBeVisible();
    await expect.element(trigger).toHaveAttribute("aria-expanded", "true");
  });

  it("warns in development about a control it can't label", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    await render(
      <Field label="Notes">
        <textarea aria-label="Notes" />
      </Field>,
    );
    expect(error).toHaveBeenCalledWith(
      expect.stringContaining("<Field> labels <Input>, <Textarea>, <Select>, or <Checkbox>."),
    );
  });
});

describe("Field in a spec", () => {
  const actions = createActionRegistry({});
  const options = ["s", "m", "l"].map((value) => ({
    component: "option",
    props: { value, label: value.toUpperCase() },
  }));

  it("labels a select, which then needs no accessibleLabel", async () => {
    const onIssues = vi.fn();
    const screen = await render(
      <SpecRenderer
        spec={{
          component: "field",
          props: { label: "Size", description: "Sizes run small." },
          slots: { control: { component: "select", slots: { options } } },
        }}
        actions={actions}
        onIssues={onIssues}
      />,
    );
    const trigger = screen.getByRole("combobox", { name: "Size" });
    expect(describedBy(trigger.element())).toEqual(["Sizes run small."]);
    expect(onIssues).not.toHaveBeenCalled();
  });

  it("labels an input, which then needs no accessibleLabel", async () => {
    const onIssues = vi.fn();
    const screen = await render(
      <SpecRenderer
        spec={{
          component: "field",
          props: { label: "Email", description: "We never share it." },
          slots: { control: { component: "input", props: { type: "email" } } },
        }}
        actions={actions}
        onIssues={onIssues}
      />,
    );
    const textbox = screen.getByRole("textbox", { name: "Email" });
    expect(describedBy(textbox.element())).toEqual(["We never share it."]);
    expect(onIssues).not.toHaveBeenCalled();
  });

  it("rejects a select or an input with no name outside a field", async () => {
    const onIssues = vi.fn();
    await render(
      <SpecRenderer
        spec={[{ component: "select", slots: { options } }, { component: "input" }]}
        actions={actions}
        onIssues={onIssues}
      />,
    );
    const issues = onIssues.mock.calls[0]?.[0] as { code: string; path: string }[];
    expect(issues.map(({ code, path }) => `${code} ${path}`)).toEqual([
      "missing_required 0.props.accessibleLabel",
      "missing_required 1.props.accessibleLabel",
    ]);
  });
});
