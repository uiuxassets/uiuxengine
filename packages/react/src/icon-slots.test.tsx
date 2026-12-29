import "../styles.css";
import { IconArrowRight } from "@uiuxicons/react/icons/arrow-right";
import { IconPlay } from "@uiuxicons/react/icons/play";
import type { ComponentType } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { render } from "vitest-browser-react";
import { Button } from "./button.tsx";
import type { IconSource } from "./icons.tsx";
import { LinkButton } from "./link-button.tsx";
import { Menu } from "./menu.tsx";
import { MenuItem } from "./menu-item.tsx";

afterEach(() => {
  vi.restoreAllMocks();
});

interface Content {
  label?: string | undefined;
  accessibleLabel?: string | undefined;
  icon?: IconSource | undefined;
  iconEnd?: IconSource | undefined;
}

const controls: { name: string; ends: boolean; Control: ComponentType<Content> }[] = [
  { name: "Button", ends: true, Control: (content) => <Button {...(content as object)} /> },
  {
    name: "Button while loading",
    ends: true,
    Control: (content) => <Button loading {...(content as object)} />,
  },
  {
    name: "LinkButton",
    ends: true,
    Control: (content) => <LinkButton href="/" {...(content as object)} />,
  },
  {
    name: "Menu",
    ends: false,
    Control: (content) => (
      <Menu {...(content as object)}>
        <MenuItem value="copy" label="Copy" />
      </Menu>
    ),
  },
];

function combinations(ends: boolean): Content[] {
  return [undefined, " ", "Label"].flatMap((label) =>
    [undefined, " ", "Name"].flatMap((accessibleLabel) =>
      [undefined, IconPlay].flatMap((icon) =>
        (ends ? [undefined, IconArrowRight] : [undefined]).map((iconEnd) => ({
          label,
          accessibleLabel,
          icon,
          iconEnd,
        })),
      ),
    ),
  );
}

describe.each(controls)("$name's label and icons", ({ ends, Control }) => {
  it("report every combination the contract rules out, and name every one it allows", async () => {
    for (const content of combinations(ends)) {
      const { label, accessibleLabel, icon, iconEnd } = content;
      const allowed = Boolean(label?.trim() || (icon && accessibleLabel?.trim() && !iconEnd));
      const where = JSON.stringify({ label, accessibleLabel, icon: !!icon, iconEnd: !!iconEnd });
      const error = vi.spyOn(console, "error").mockImplementation(() => {});
      const screen = await render(<Control {...content} />);
      const reported = error.mock.calls.some(
        ([message]) => String(message).includes("needs a") || String(message).includes("iconEnd"),
      );
      expect(reported, where).toBe(!allowed);
      const control = screen.container.querySelector<HTMLElement>("button, a");
      if (!control) throw new Error(`Nothing rendered for ${where}`);
      if (allowed) {
        const name = accessibleLabel?.trim() || label?.trim() || "";
        await expect.element(control).toHaveAccessibleName(name);
      }
      await screen.unmount();
      error.mockRestore();
    }
  });
});

describe("an end icon without a label", () => {
  it("is still rendered, next to the development error", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const screen = await render(<Button accessibleLabel="Next" iconEnd={IconArrowRight} />);
    expect(screen.container.querySelector('[data-uiux-part="icon-end"] svg')).not.toBeNull();
    expect(error).toHaveBeenCalledWith(
      expect.stringContaining("<Button> iconEnd: A button's iconEnd follows its label."),
    );
  });
});
