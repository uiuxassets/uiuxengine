import "../styles.css";
import { describe, expect, it } from "vitest";
import { render } from "vitest-browser-react";
import { Button } from "./button.tsx";
import { Dialog } from "./dialog.tsx";
import { Field } from "./field.tsx";
import { Heading, HeadingLevelProvider } from "./heading.tsx";
import { Input } from "./input.tsx";
import { Stack } from "./stack.tsx";
import { Text } from "./text.tsx";

const field = (label: string) => (
  <Field key={label} label={label}>
    <Input />
  </Field>
);
const boxes = (container: Element) =>
  [...(container.querySelector('.uiux-stack > [data-uiux-part="items"]')?.children ?? [])].map(
    (item) => item.getBoundingClientRect(),
  );

async function row(width: number, children: React.ReactNode) {
  const screen = await render(
    <div style={{ width }}>
      <Stack direction="horizontal">{children}</Stack>
    </div>,
  );
  return boxes(screen.container);
}

describe("Stack", () => {
  it("shares a row between items that fill, and keeps the size of one that hugs", async () => {
    const alone = await render(<Button label="Save" />);
    const own = alone.container.querySelector("button")?.getBoundingClientRect().width ?? 0;
    const [first, second, button] = await row(800, [
      field("One"),
      field("Two"),
      <Button key="save" label="Save" />,
    ]);
    expect(button?.width).toBeCloseTo(own, 0);
    expect(first?.width).toBeCloseTo((800 - 32 - own) / 2, 0);
    expect(second?.width).toBeCloseTo(first?.width ?? 0, 0);
    expect(second?.top).toBe(first?.top);
  });

  it("wraps items that would be narrower than their minimum, with the same gap between rows", async () => {
    const [first, second] = await row(300, [field("One"), field("Two")]);
    expect(first?.width).toBeCloseTo(300, 0);
    expect(second?.width).toBeCloseTo(300, 0);
    expect((second?.top ?? 0) - (first?.bottom ?? 0)).toBeCloseTo(16, 0);
  });

  it("gives an item that fills the width of a column, and keeps one that hugs", async () => {
    const screen = await render(
      <div style={{ width: 400 }}>
        <Stack>
          {field("One")}
          <Button label="Save" />
        </Stack>
      </div>,
    );
    const [first, button] = boxes(screen.container);
    expect(first?.width).toBeCloseTo(400, 0);
    expect(button?.width).toBeLessThan(200);
  });

  it("lays out a column inside a row as a column", async () => {
    const [left] = await row(600, [
      <Stack key="left">
        {field("One")}
        {field("Two")}
      </Stack>,
      <Stack key="right">{field("Three")}</Stack>,
    ]);
    expect(left?.width).toBeCloseTo(292, 0);
    const inner = [...document.querySelectorAll(".uiux-stack .uiux-stack .uiux-field")].map(
      (item) => item.getBoundingClientRect(),
    );
    expect(inner[0]?.width).toBeCloseTo(292, 0);
    expect(inner[1]?.top).toBeGreaterThan(inner[0]?.bottom ?? 0);
  });

  it("lets a class of the host's size an item", async () => {
    const screen = await render(
      <div style={{ width: 800 }}>
        <style>{".narrow { flex: 0 0 200px; }"}</style>
        <Stack direction="horizontal">
          <Text className="narrow" text="One" />
          <Text text="Two" />
        </Stack>
      </div>,
    );
    expect(boxes(screen.container)[0]?.width).toBeCloseTo(200, 0);
  });
});

describe("Heading", () => {
  const levels = (container: Element) =>
    [...container.querySelectorAll(".uiux-heading")].map((element) => element.tagName);
  const all = (
    <>
      <Heading text="One" level="title" />
      <Heading text="Two" />
      <Heading text="Three" level="group" />
    </>
  );

  it("starts at h2, or where the host says, and never goes past h6", async () => {
    expect(levels((await render(all)).container)).toEqual(["H2", "H3", "H4"]);
    const deep = await render(<HeadingLevelProvider level={5}>{all}</HeadingLevelProvider>);
    expect(levels(deep.container)).toEqual(["H5", "H6", "H6"]);
  });

  it("starts below a dialog's own title inside one", async () => {
    const screen = await render(
      <Dialog title="Sure?" defaultOpen>
        {all}
      </Dialog>,
    );
    expect(levels(screen.container)).toEqual(["H3", "H4", "H5"]);
  });
});
