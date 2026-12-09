import { applyDefaults, icon, resolveDesign } from "@uiuxengine/core";
import { describe, expect, it } from "vitest";
import { linkContract, linkDesign } from "../index.ts";

const link = (props: Record<string, unknown>, states: Record<string, string | boolean> = {}) =>
  resolveDesign(linkDesign, {
    props: applyDefaults(linkContract, { href: "/", label: "Docs", ...props }),
    states,
  });

const part = (resolved: ReturnType<typeof link>, id: string) =>
  resolved.children.find((child) => child.id === id);

const underlined = (resolved: ReturnType<typeof link>) => {
  const label = part(resolved, "label");
  return label?.kind === "text" && label.style.decoration === "underline";
};

describe("link design", () => {
  it("is text in the link colors, sized by its text", () => {
    const rest = link({});
    expect(rest.style).toEqual({
      radius: { token: "radius.control" },
      foreground: { token: "color.fg.link" },
    });
    expect(rest.layout.padding).toEqual({ x: 0, y: 0 });
    expect(rest.layout.height).toBe("hug");
    expect(link({}, { pointer: "hover" }).style.foreground).toEqual({
      token: "color.fg.link-hover",
    });
  });

  it("underlines an inline link always, and one on its own on hover and press", () => {
    expect(underlined(link({}))).toBe(false);
    expect(underlined(link({}, { pointer: "hover" }))).toBe(true);
    expect(underlined(link({}, { pointer: "pressed" }))).toBe(true);
    expect(underlined(link({}, { focus: true }))).toBe(false);
    expect(link({}, { focus: true }).style.ring).toBeDefined();
    expect(underlined(link({ inline: true }, { inline: true }))).toBe(true);
  });

  it("shows its icon only on its own", () => {
    expect(part(link({ trailingIcon: icon("arrow-right") }), "trailing-icon")?.visibleWhen).toEqual(
      [
        { prop: "trailingIcon", present: true },
        { prop: "inline", equals: false },
      ],
    );
  });
});
