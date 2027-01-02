import "../styles.css";
import axe from "axe-core";
import { afterEach, describe, expect, it, vi } from "vitest";
import { commands, userEvent } from "vitest/browser";
import { render } from "vitest-browser-react";
import { Option } from "./option.tsx";
import { Select, type SelectProps } from "./select.tsx";

afterEach(() => {
  vi.restoreAllMocks();
});

const fruit = [
  { value: "apple", label: "Apple" },
  { value: "apricot", label: "Apricot" },
  { value: "banana", label: "Banana", disabled: true },
  { value: "blueberry", label: "Blueberry" },
  { value: "cherry", label: "Cherry" },
];

function Fruit(props: Partial<SelectProps>) {
  return (
    <Select accessibleLabel="Fruit" placeholder="Choose a fruit" {...props}>
      {fruit.map((option) => (
        <Option key={option.value} {...option} />
      ))}
    </Select>
  );
}

async function renderSelect(props: Partial<SelectProps> = {}) {
  const screen = await render(
    <div data-uiux-color-mode="light" style={{ padding: 40 }}>
      <Fruit {...props} />
    </div>,
  );
  const trigger = screen.getByRole("combobox", { name: "Fruit" });
  const element = trigger.element() as HTMLButtonElement;
  const list = () => document.getElementById(element.getAttribute("aria-controls") ?? "");
  const isOpen = () => list()?.matches(":popover-open") ?? false;
  const active = () => {
    const id = element.getAttribute("aria-activedescendant");
    return id ? (document.getElementById(id)?.textContent ?? null) : null;
  };
  return { screen, trigger, element, list, isOpen, active };
}

describe("Select", () => {
  it("is a combobox button that names its listbox, shows its placeholder and has no axe violations", async () => {
    const { screen, trigger, element } = await renderSelect();
    await expect.element(trigger).toHaveAttribute("aria-expanded", "false");
    await expect.element(trigger).toHaveAttribute("aria-haspopup", "listbox");
    await expect.element(trigger).toHaveTextContent("Choose a fruit");
    expect(element.tagName).toBe("BUTTON");
    expect(element.hasAttribute("aria-activedescendant")).toBe(false);
    const listbox = screen.getByRole("listbox", { includeHidden: true });
    await expect.element(listbox).toHaveAttribute("aria-label", "Fruit");
    const results = await axe.run(screen.container);
    expect(results.violations.map(({ id }) => id)).toEqual([]);
  });

  it("opens with the keyboard at the selected option, moves past disabled ones and chooses with Enter", async () => {
    const onValueChange = vi.fn();
    const onOpenChange = vi.fn();
    const { element, isOpen, active } = await renderSelect({
      defaultValue: "apricot",
      onValueChange,
      onOpenChange,
    });
    element.focus();
    await userEvent.keyboard("{ArrowDown}");
    await vi.waitFor(() => expect(isOpen()).toBe(true));
    expect(active()).toBe("Apricot");
    expect(element.getAttribute("aria-expanded")).toBe("true");
    await userEvent.keyboard("{ArrowDown}");
    expect(active()).toBe("Blueberry");
    await userEvent.keyboard("{End}{ArrowDown}");
    expect(active()).toBe("Cherry");
    await userEvent.keyboard("{Enter}");
    await vi.waitFor(() => expect(isOpen()).toBe(false));
    expect(onValueChange).toHaveBeenCalledExactlyOnceWith({ value: "cherry" });
    expect(onOpenChange.mock.calls).toEqual([[{ open: true }], [{ open: false }]]);
    expect(onValueChange.mock.invocationCallOrder[0]).toBeLessThan(
      onOpenChange.mock.invocationCallOrder[1] ?? 0,
    );
    expect(element.textContent).toContain("Cherry");
    expect(document.activeElement).toBe(element);
  });

  it("closes without a change on Escape and on Tab, and Escape doesn't reach the page", async () => {
    const onValueChange = vi.fn();
    const onPageKey = vi.fn();
    document.addEventListener("keydown", onPageKey);
    try {
      const { element, isOpen } = await renderSelect({ onValueChange });
      element.focus();
      await userEvent.keyboard("{Enter}{ArrowDown}");
      await vi.waitFor(() => expect(isOpen()).toBe(true));
      await userEvent.keyboard("{Escape}");
      await vi.waitFor(() => expect(isOpen()).toBe(false));
      expect(onPageKey.mock.calls.some(([event]) => event.key === "Escape")).toBe(false);
      await userEvent.keyboard("{Enter}{ArrowDown}");
      await vi.waitFor(() => expect(isOpen()).toBe(true));
      await userEvent.keyboard("{Tab}");
      await vi.waitFor(() => expect(isOpen()).toBe(false));
      expect(onValueChange).not.toHaveBeenCalled();
    } finally {
      document.removeEventListener("keydown", onPageKey);
    }
  });

  it("opens on a printable character at the first enabled match, and types ahead while open", async () => {
    const { element, isOpen, active } = await renderSelect();
    element.focus();
    await userEvent.keyboard("b");
    await vi.waitFor(() => expect(isOpen()).toBe(true));
    expect(active()).toBe("Blueberry");
    await userEvent.keyboard("l");
    expect(active()).toBe("Blueberry");
    await userEvent.keyboard("x");
    expect(active()).toBe("Blueberry");
    await new Promise((resolve) => setTimeout(resolve, 600));
    await userEvent.keyboard("a");
    expect(active()).toBe("Apple");
    await userEvent.keyboard("a");
    expect(active()).toBe("Apricot");
  });

  it("chooses with the pointer, keeps focus on the trigger, and ignores disabled options", async () => {
    const onValueChange = vi.fn();
    const { screen, trigger, element, isOpen } = await renderSelect({ onValueChange });
    await trigger.click();
    await vi.waitFor(() => expect(isOpen()).toBe(true));
    expect(document.activeElement).toBe(element);
    await screen.getByRole("option", { name: "Banana" }).click({ force: true });
    expect(onValueChange).not.toHaveBeenCalled();
    expect(isOpen()).toBe(true);
    await screen.getByRole("option", { name: "Cherry" }).click();
    await vi.waitFor(() => expect(isOpen()).toBe(false));
    expect(onValueChange).toHaveBeenCalledWith({ value: "cherry" });
    expect(document.activeElement).toBe(element);
  });

  it("emits only openChange when the selected option is chosen again", async () => {
    const onValueChange = vi.fn();
    const onOpenChange = vi.fn();
    const { element, isOpen } = await renderSelect({
      defaultValue: "apple",
      onValueChange,
      onOpenChange,
    });
    element.focus();
    await userEvent.keyboard("{Enter}");
    await vi.waitFor(() => expect(isOpen()).toBe(true));
    await userEvent.keyboard("{Enter}");
    await vi.waitFor(() => expect(isOpen()).toBe(false));
    expect(onValueChange).not.toHaveBeenCalled();
    expect(onOpenChange).toHaveBeenCalledTimes(2);
  });

  it("keeps a controlled value until the host passes the new one, and never echoes host changes", async () => {
    const onValueChange = vi.fn();
    const { screen, element, isOpen } = await renderSelect({ value: "apple", onValueChange });
    element.focus();
    await userEvent.keyboard("{Enter}{ArrowDown}{Enter}");
    await vi.waitFor(() => expect(isOpen()).toBe(false));
    expect(onValueChange).toHaveBeenCalledWith({ value: "apricot" });
    expect(element.textContent).toContain("Apple");
    await screen.rerender(
      <div data-uiux-color-mode="light">
        <Fruit value="cherry" onValueChange={onValueChange} />
      </div>,
    );
    await expect.element(screen.getByRole("combobox")).toHaveTextContent("Cherry");
    expect(onValueChange).toHaveBeenCalledTimes(1);
  });

  it("asks to close when it becomes disabled while open", async () => {
    const onOpenChange = vi.fn();
    const { screen, isOpen } = await renderSelect({ defaultOpen: true, onOpenChange });
    await vi.waitFor(() => expect(isOpen()).toBe(true));
    await screen.rerender(
      <div data-uiux-color-mode="light">
        <Fruit defaultOpen onOpenChange={onOpenChange} disabled />
      </div>,
    );
    await vi.waitFor(() => expect(onOpenChange).toHaveBeenCalledWith({ open: false }));
    expect(isOpen()).toBe(false);
  });
});

describe("Select labelling", () => {
  it("is named by a label element pointing at its id, which opens it", async () => {
    const error = vi.spyOn(console, "error");
    const screen = await render(
      <div data-uiux-color-mode="light">
        <label htmlFor="fruit">Favourite fruit</label>
        <Select id="fruit">
          <Option value="apple" label="Apple" />
        </Select>
      </div>,
    );
    const trigger = screen.getByRole("combobox", { name: "Favourite fruit" });
    await expect.element(trigger).toBeVisible();
    await screen.getByText("Favourite fruit").click();
    await expect.element(trigger).toHaveAttribute("aria-expanded", "true");
    await expect.element(screen.getByRole("listbox", { name: "Favourite fruit" })).toBeVisible();
    expect(error).not.toHaveBeenCalled();
  });

  it("names its list by the elements aria-labelledby names, not by its value", async () => {
    const screen = await render(
      <div data-uiux-color-mode="light">
        <span id="fruit-heading">Fruit basket</span>
        <Select aria-labelledby="fruit-heading" defaultValue="apple" defaultOpen>
          <Option value="apple" label="Apple" />
        </Select>
      </div>,
    );
    await expect.element(screen.getByRole("combobox", { name: "Fruit basket" })).toBeVisible();
    await expect.element(screen.getByRole("listbox", { name: "Fruit basket" })).toBeVisible();
  });

  it("reports a select with no name in development", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    await render(
      <Select>
        <Option value="apple" label="Apple" />
      </Select>,
    );
    expect(error).toHaveBeenCalledWith(expect.stringContaining("has no accessible name"));
  });

  it("reports duplicate values and a value that names no option in development", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    await render(
      <Select accessibleLabel="Fruit" value="pear">
        <Option value="apple" label="Apple" />
        <Option value="apple" label="Apple again" />
      </Select>,
    );
    const message = String(error.mock.calls[0]?.[0]);
    expect(message).toContain('Key "apple" is used by an earlier item.');
    expect(message).toContain('The value "pear" isn\'t the value of any option.');
  });
});

describe("Select in a form", () => {
  it("submits its value under its name", async () => {
    const screen = await render(
      <form>
        <Fruit name="fruit" defaultValue="cherry" />
      </form>,
    );
    const form = screen.container.querySelector("form") as HTMLFormElement;
    expect(new FormData(form).get("fruit")).toBe("cherry");
  });

  it("blocks submission while required and empty, and moves focus to the trigger", async () => {
    const onSubmit = vi.fn((event: SubmitEvent) => event.preventDefault());
    const screen = await render(
      <form onSubmit={(event) => onSubmit(event.nativeEvent as SubmitEvent)}>
        <Fruit name="fruit" required />
        <button type="submit">Send</button>
      </form>,
    );
    await screen.getByRole("button", { name: "Send" }).click();
    expect(onSubmit).not.toHaveBeenCalled();
    await vi.waitFor(() =>
      expect(document.activeElement).toBe(screen.getByRole("combobox").element()),
    );
    await expect.element(screen.getByRole("combobox")).toHaveAttribute("aria-required", "true");
    // A message the browser kept would appear a moment later, over the first option.
    await new Promise((resolve) => setTimeout(resolve, 300));
    await screen.getByRole("combobox").click();
    await screen.getByRole("option", { name: "Apple" }).click();
    await expect.element(screen.getByRole("combobox")).toHaveTextContent("Apple");
  });

  it("returns to its initial value on reset, and reports the change", async () => {
    const onValueChange = vi.fn();
    const screen = await render(
      <form>
        <Fruit name="fruit" defaultValue="apple" onValueChange={onValueChange} />
        <button type="reset">Reset</button>
      </form>,
    );
    const trigger = screen.getByRole("combobox");
    (trigger.element() as HTMLElement).focus();
    await userEvent.keyboard("{Enter}{End}{Enter}");
    await expect.element(trigger).toHaveTextContent("Cherry");
    await screen.getByRole("button", { name: "Reset" }).click();
    await expect.element(trigger).toHaveTextContent("Apple");
    expect(onValueChange.mock.calls).toEqual([[{ value: "cherry" }], [{ value: "apple" }]]);
    const form = screen.container.querySelector("form") as HTMLFormElement;
    expect(new FormData(form).get("fruit")).toBe("apple");
  });

  /** Renders a Select in a disabled fieldset next to a disabled one, for comparison. */
  async function renderInDisabledFieldset(props: Partial<SelectProps> = {}) {
    const screen = await render(
      <form data-uiux-color-mode="light">
        <fieldset disabled>
          <Fruit name="fruit" {...props} />
        </fieldset>
        <Select accessibleLabel="Reference" disabled>
          <Option value="apple" label="Apple" />
        </Select>
      </form>,
    );
    const trigger = screen.getByRole("combobox", { name: "Fruit" }).element() as HTMLElement;
    const reference = screen.getByRole("combobox", { name: "Reference" }).element() as HTMLElement;
    return { screen, trigger, reference };
  }

  it("is natively disabled by a disabled fieldset", async () => {
    const { trigger } = await renderInDisabledFieldset();
    expect(trigger.matches(":disabled")).toBe(true);
  });

  it("looks disabled in a disabled fieldset", async () => {
    const { trigger, reference } = await renderInDisabledFieldset();
    expect(getComputedStyle(trigger).backgroundColor).toBe(
      getComputedStyle(reference).backgroundColor,
    );
  });

  it("doesn't open in a disabled fieldset", async () => {
    const { trigger } = await renderInDisabledFieldset({ defaultOpen: true });
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const list = document.getElementById(trigger.getAttribute("aria-controls") ?? "");
    expect(list?.matches(":popover-open")).toBe(false);
  });

  it("can't be changed by a person in a disabled fieldset", async () => {
    const onValueChange = vi.fn();
    await renderInDisabledFieldset({ defaultOpen: true, onValueChange });
    document.querySelector<HTMLElement>('[role="option"]')?.click();
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it("can be opened again once its fieldset is enabled", async () => {
    const { screen, trigger } = await renderInDisabledFieldset();
    screen.container.querySelector("fieldset")?.removeAttribute("disabled");
    await vi.waitFor(() => expect(trigger.matches(":disabled")).toBe(false));
    trigger.focus();
    await userEvent.keyboard("{ArrowDown}");
    const list = document.getElementById(trigger.getAttribute("aria-controls") ?? "");
    await vi.waitFor(() => expect(list?.matches(":popover-open")).toBe(true));
  });

  it("is disabled by a disabled fieldset, and then submits nothing", async () => {
    const screen = await render(
      <form>
        <fieldset disabled>
          <Fruit name="fruit" defaultValue="apple" />
        </fieldset>
      </form>,
    );
    await expect.element(screen.getByRole("combobox")).toBeDisabled();
    const form = screen.container.querySelector("form") as HTMLFormElement;
    expect(new FormData(form).get("fruit")).toBeNull();
  });
});

describe("Select as an overlay", () => {
  it("shows a forced open list in place, 4px below its trigger and as wide as it", async () => {
    const { element, list } = await renderSelect({ "data-uiux-open": "" } as Partial<SelectProps>);
    const panel = list();
    expect(panel?.hasAttribute("popover")).toBe(false);
    const trigger = element.getBoundingClientRect();
    const box = panel?.getBoundingClientRect();
    expect(box?.top).toBeCloseTo(trigger.bottom + 4, 0);
    expect(box?.left).toBeCloseTo(trigger.left, 0);
    expect(box?.width).toBeCloseTo(trigger.width, 0);
  });

  it("has no axe violations while open, and every relationship names a real element", async () => {
    const { screen, element, isOpen, list } = await renderSelect({ defaultValue: "cherry" });
    element.focus();
    await userEvent.keyboard("{ArrowDown}");
    await vi.waitFor(() => expect(isOpen()).toBe(true));
    for (const attribute of ["aria-controls", "aria-activedescendant"]) {
      const id = element.getAttribute(attribute);
      expect(id && document.getElementById(id), attribute).toBeTruthy();
    }
    const options = [...(list()?.querySelectorAll('[role="option"]') ?? [])];
    expect(options).toHaveLength(fruit.length);
    expect(new Set(options.map((option) => option.id)).size).toBe(fruit.length);
    expect(options.filter((option) => option.getAttribute("aria-selected") === "true")).toEqual([
      document.getElementById(element.getAttribute("aria-activedescendant") ?? ""),
    ]);
    const results = await axe.run(screen.container);
    expect(results.violations.map(({ id }) => id)).toEqual([]);
  });

  it("closes without choosing on a click outside it", async () => {
    const onValueChange = vi.fn();
    const onOpenChange = vi.fn();
    const screen = await render(
      <div data-uiux-color-mode="light">
        <p>Outside</p>
        <Fruit onValueChange={onValueChange} onOpenChange={onOpenChange} />
      </div>,
    );
    const trigger = screen.getByRole("combobox");
    await trigger.click();
    await expect.element(trigger).toHaveAttribute("aria-expanded", "true");
    await screen.getByText("Outside").click();
    await expect.element(trigger).toHaveAttribute("aria-expanded", "false");
    expect(document.querySelector(":popover-open")).toBeNull();
    expect(onValueChange).not.toHaveBeenCalled();
    expect(onOpenChange.mock.calls).toEqual([[{ open: true }], [{ open: false }]]);
  });

  it("follows a controlled open, and asks the host to close on Escape", async () => {
    const onOpenChange = vi.fn();
    const { screen, isOpen } = await renderSelect({ open: true, onOpenChange });
    await vi.waitFor(() => expect(isOpen()).toBe(true));
    await userEvent.keyboard("{Escape}");
    expect(onOpenChange).toHaveBeenCalledWith({ open: false });
    await vi.waitFor(() => expect(isOpen()).toBe(true));
    await screen.rerender(
      <div data-uiux-color-mode="light">
        <Fruit open={false} onOpenChange={onOpenChange} />
      </div>,
    );
    await vi.waitFor(() => expect(isOpen()).toBe(false));
    expect(onOpenChange).toHaveBeenCalledTimes(1);
  });

  it("scrolls the active option into view as it moves", async () => {
    const many = Array.from({ length: 40 }, (_, index) => `Item ${index + 1}`);
    const screen = await render(
      <div data-uiux-color-mode="light">
        <Select accessibleLabel="Items">
          {many.map((label) => (
            <Option key={label} value={label} label={label} />
          ))}
        </Select>
      </div>,
    );
    const trigger = screen.getByRole("combobox").element() as HTMLElement;
    trigger.focus();
    await userEvent.keyboard("{ArrowDown}");
    const list = document.getElementById(trigger.getAttribute("aria-controls") ?? "");
    await vi.waitFor(() => expect(list?.matches(":popover-open")).toBe(true));
    if (!list) throw new Error("No list");
    expect(list.scrollHeight).toBeGreaterThan(list.clientHeight);
    await userEvent.keyboard("{End}");
    const visible = () => {
      const option = document.getElementById(trigger.getAttribute("aria-activedescendant") ?? "");
      const box = option?.getBoundingClientRect();
      const bounds = list.getBoundingClientRect();
      return Boolean(box && box.top >= bounds.top - 1 && box.bottom <= bounds.bottom + 1);
    };
    await vi.waitFor(() => expect(visible()).toBe(true));
    expect(list.scrollTop).toBeGreaterThan(0);
    await userEvent.keyboard("{Home}");
    await vi.waitFor(() => expect(visible()).toBe(true));
    expect(list.scrollTop).toBeLessThan(list.clientHeight);
  });

  /** Two selects a host holds open. Auto popovers close each other, so both can't be shown. */
  async function holdTwoOpen() {
    const onOpenChange = vi.fn();
    await render(
      <div data-uiux-color-mode="light">
        <Select accessibleLabel="First" open onOpenChange={onOpenChange}>
          <Option value="a" label="A" />
        </Select>
        <Select accessibleLabel="Second" open onOpenChange={onOpenChange}>
          <Option value="b" label="B" />
        </Select>
      </div>,
    );
    await new Promise((resolve) => setTimeout(resolve, 300));
    return onOpenChange;
  }

  it("settles when a host holds two selects open", async () => {
    const onOpenChange = await holdTwoOpen();
    const settled = onOpenChange.mock.calls.length;
    await new Promise((resolve) => setTimeout(resolve, 300));
    expect(onOpenChange.mock.calls.length).toBe(settled);
  });

  // ADR 0030: a list another one displaced is closed, and its trigger says so.
  it("never reports a list expanded that isn't shown", async () => {
    await holdTwoOpen();
    const triggers = [...document.querySelectorAll('[role="combobox"]')];
    expect(
      triggers.map((trigger) => {
        const list = document.getElementById(trigger.getAttribute("aria-controls") ?? "");
        return trigger.getAttribute("aria-expanded") === String(list?.matches(":popover-open"));
      }),
    ).toEqual([true, true]);
  });

  it("opens by key when another list displaced it, and displaces that one", async () => {
    await holdTwoOpen();
    const triggers = [...document.querySelectorAll<HTMLElement>('[role="combobox"]')];
    const displaced = triggers.find((trigger) => trigger.getAttribute("aria-expanded") === "false");
    if (!displaced) throw new Error("Expected a displaced select.");
    displaced.focus();
    await userEvent.keyboard("{ArrowDown}");
    await vi.waitFor(() =>
      expect(triggers.map((trigger) => trigger === displaced)).toEqual(
        triggers.map((trigger) => trigger.getAttribute("aria-expanded") === "true"),
      ),
    );
    const list = document.getElementById(displaced.getAttribute("aria-controls") ?? "");
    expect(list?.matches(":popover-open")).toBe(true);
  });

  /** A select the host keeps open, after a person presses Escape once. */
  async function refuseOneClose() {
    const onOpenChange = vi.fn();
    const { element, isOpen } = await renderSelect({ open: true, onOpenChange });
    await vi.waitFor(() => expect(isOpen()).toBe(true));
    element.focus();
    await userEvent.keyboard("{Escape}");
    await vi.waitFor(() => expect(isOpen()).toBe(true));
    return onOpenChange;
  }

  it("reports a close request the host then refuses", async () => {
    expect((await refuseOneClose()).mock.calls).toEqual([[{ open: false }]]);
  });

  it("reports the next close request after the host refused one", async () => {
    const onOpenChange = await refuseOneClose();
    await userEvent.keyboard("{Escape}");
    expect(onOpenChange.mock.calls).toEqual([[{ open: false }], [{ open: false }]]);
  });

  it("leaves nothing open when it's removed while open", async () => {
    const { screen, isOpen } = await renderSelect({ defaultOpen: true });
    await vi.waitFor(() => expect(isOpen()).toBe(true));
    await screen.rerender(<div data-uiux-color-mode="light" />);
    expect(document.querySelector(":popover-open")).toBeNull();
  });
});

describe("Select values", () => {
  it("shows its placeholder for the empty value, selects nothing and submits an empty string", async () => {
    const onValueChange = vi.fn();
    const screen = await render(
      <form>
        <Fruit name="fruit" value="apple" onValueChange={onValueChange} />
      </form>,
    );
    const form = screen.container.querySelector("form") as HTMLFormElement;
    await expect.element(screen.getByRole("combobox")).toHaveTextContent("Apple");
    await screen.rerender(
      <form>
        <Fruit name="fruit" value={null} onValueChange={onValueChange} />
      </form>,
    );
    await expect.element(screen.getByRole("combobox")).toHaveTextContent("Choose a fruit");
    const selected = screen.container.querySelectorAll('[aria-selected="true"]');
    expect(selected).toHaveLength(0);
    expect(new FormData(form).get("fruit")).toBe("");
    expect(onValueChange).not.toHaveBeenCalled();
  });

  const withoutCherry = fruit.filter((option) => option.value !== "cherry");

  /**
   * A required Select whose value is "cherry", controlled or not, rendered with and then without
   * the Cherry option.
   */
  async function removeCherry(mode: "controlled" | "uncontrolled") {
    const onValueChange = vi.fn();
    const value = mode === "controlled" ? { value: "cherry" } : { defaultValue: "cherry" };
    const view = (options: typeof fruit) => (
      <form>
        <Select
          accessibleLabel="Fruit"
          placeholder="Choose a fruit"
          name="fruit"
          required
          onValueChange={onValueChange}
          {...value}
        >
          {options.map((option) => (
            <Option key={option.value} {...option} />
          ))}
        </Select>
      </form>
    );
    vi.spyOn(console, "error").mockImplementation(() => {});
    const screen = await render(view(fruit));
    await screen.rerender(view(withoutCherry));
    const form = screen.container.querySelector("form") as HTMLFormElement;
    const trigger = screen.getByRole("combobox");
    return { screen, form, trigger, onValueChange, restore: () => screen.rerender(view(fruit)) };
  }

  for (const mode of ["controlled", "uncontrolled"] as const) {
    // Invariant (ADR 0025): a change to the items never rewrites the value.
    it(`keeps an ${mode} value whose option goes, and shows it again when the option returns`, async () => {
      const { trigger, onValueChange, restore } = await removeCherry(mode);
      await expect.element(trigger).toHaveTextContent("Choose a fruit");
      await restore();
      await expect.element(trigger).toHaveTextContent("Cherry");
      expect(onValueChange).not.toHaveBeenCalled();
    });

    // ADR 0030: what the trigger shows and what the form submits agree.
    it(`submits nothing and fails required for an ${mode} value that names no option`, async () => {
      const { form } = await removeCherry(mode);
      expect(new FormData(form).get("fruit")).toBe("");
      expect(form.checkValidity()).toBe(false);
    });
  }

  it("keeps hostile values as data, and never builds ids from them", async () => {
    const hostile = ["__proto__", "constructor", '" onmouseover="alert(1)', "a b#c>d"];
    const onValueChange = vi.fn();
    const screen = await render(
      <form>
        <Select name="pick" accessibleLabel="Pick" onValueChange={onValueChange}>
          {hostile.map((value, index) => (
            <Option key={value} value={value} label={`Choice ${index + 1}`} />
          ))}
        </Select>
      </form>,
    );
    const trigger = screen.getByRole("combobox");
    await trigger.click();
    const options = [...document.querySelectorAll<HTMLElement>('[role="option"]')];
    expect(options).toHaveLength(hostile.length);
    for (const option of options) {
      expect(hostile.some((value) => option.id.includes(value))).toBe(false);
      expect(option.getAttributeNames().filter((name) => name.startsWith("on"))).toEqual([]);
    }
    await screen.getByRole("option", { name: "Choice 3" }).click();
    expect(onValueChange).toHaveBeenCalledWith({ value: '" onmouseover="alert(1)' });
    await trigger.click();
    await screen.getByRole("option", { name: "Choice 1" }).click();
    expect(onValueChange).toHaveBeenLastCalledWith({ value: "__proto__" });
    const form = screen.container.querySelector("form") as HTMLFormElement;
    expect(new FormData(form).get("pick")).toBe("__proto__");
    expect(Object.prototype).not.toHaveProperty("alert");
  });
});

declare module "vitest/browser" {
  interface BrowserCommands {
    emulateMedia: (media: {
      contrast?: "more" | null;
      forcedColors?: "active" | null;
      reducedMotion?: "reduce" | null;
    }) => Promise<void>;
  }
}

describe("Select with system preferences", () => {
  afterEach(async () => {
    await commands.emulateMedia({ forcedColors: null, reducedMotion: null });
  });

  it("draws its stroke, the active option and the selected indicator in forced colors", async () => {
    await commands.emulateMedia({ forcedColors: "active" });
    const { element, isOpen, active, list } = await renderSelect({ defaultValue: "apple" });
    expect(matchMedia("(forced-colors: active)").matches).toBe(true);
    expect(getComputedStyle(element).borderTopStyle).toBe("solid");
    element.focus();
    await userEvent.keyboard("{ArrowDown}");
    await vi.waitFor(() => expect(isOpen()).toBe(true));
    expect(active()).toBe("Apple");
    const option = list()?.querySelector<HTMLElement>("[data-uiux-active]");
    expect(option && getComputedStyle(option).outlineStyle).toBe("solid");
    const indicator = option?.querySelector<HTMLElement>('[data-uiux-part="indicator"]');
    const highlight = document.createElement("span");
    highlight.style.cssText = "forced-color-adjust: none; background-color: Highlight";
    document.body.append(highlight);
    expect(indicator && getComputedStyle(indicator).backgroundColor).toBe(
      getComputedStyle(highlight).backgroundColor,
    );
    highlight.remove();
    expect(list() && getComputedStyle(list() as HTMLElement).borderTopStyle).toBe("solid");
  });

  it("doesn't animate when motion is reduced", async () => {
    const { element } = await renderSelect();
    expect(getComputedStyle(element).transitionProperty).toContain("background-color");
    await commands.emulateMedia({ reducedMotion: "reduce" });
    expect(getComputedStyle(element).transitionProperty).not.toContain("background-color");
  });
});
