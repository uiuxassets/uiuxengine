import "../styles.css";
import axe from "axe-core";
import { createRef } from "react";
import { describe, expect, it } from "vitest";
import { render } from "vitest-browser-react";
import { Bar } from "./bar.tsx";
import { Button } from "./button.tsx";
import { Panel } from "./panel.tsx";
import { Text } from "./text.tsx";

const part = (root: Element, name: string) =>
  root.querySelector(`[data-uiux-part="${name}"]`) as HTMLElement;
const box = (element: Element) => element.getBoundingClientRect();

describe("Panel", () => {
  const sized = (children: React.ReactNode) => (
    <div style={{ display: "flex", flexDirection: "column", width: 300, height: 200 }}>
      {children}
    </div>
  );

  it("fills its place and scrolls its content under the bar", async () => {
    const bodyRef = createRef<HTMLDivElement>();
    const screen = await render(
      sized(
        <Panel bar={<Bar start={<Text text="Output" />} />} bodyRef={bodyRef}>
          <div style={{ height: 600 }}>
            <Button label="Run" />
          </div>
        </Panel>,
      ),
    );
    const panel = screen.container.querySelector(".uiux-panel") as HTMLElement;
    expect([box(panel).width, box(panel).height]).toEqual([300, 200]);
    const bar = part(panel, "bar");
    const body = part(panel, "body");
    expect(bodyRef.current).toBe(body);
    expect(body.scrollHeight).toBeGreaterThan(600);
    // One stroke of the canvas is the line between the two.
    expect(box(body).top - box(bar).bottom).toBe(1);
    const before = box(bar).top;
    body.scrollTop = 100;
    expect(body.scrollTop).toBe(100);
    expect(box(bar).top).toBe(before);
  });

  it("is as tall as its content where it is given no height", async () => {
    const screen = await render(
      <div style={{ width: 300 }}>
        <Panel bar={<Bar start={<Text text="Output" />} />}>
          <div style={{ height: 600 }} />
        </Panel>
      </div>,
    );
    const body = part(screen.container, "body");
    expect(box(body).height).toBeGreaterThanOrEqual(600);
    expect(body.scrollHeight).toBe(body.clientHeight);
  });

  it("can be scrolled by keyboard when nothing in it takes the focus", async () => {
    const text = sized(
      <Panel>
        <div style={{ height: 600 }}>Text</div>
      </Panel>,
    );
    const screen = await render(text);
    const body = part(screen.container, "body");
    await expect.poll(() => body.getAttribute("tabindex")).toBe("0");
    expect((await axe.run(screen.container)).violations.map(({ id }) => id)).toEqual([]);
    await screen.rerender(
      sized(
        <Panel>
          <div style={{ height: 600 }}>
            <Button label="Run" />
          </div>
        </Panel>,
      ),
    );
    await expect.poll(() => body.getAttribute("tabindex")).toBe(null);
    await screen.rerender(sized(<Panel>Text</Panel>));
    await expect.poll(() => body.getAttribute("tabindex")).toBe(null);
  });
});

describe("Bar", () => {
  const wide = (bar: React.ReactNode) => <div style={{ width: 600 }}>{bar}</div>;
  const block = (width: number) => <div style={{ width, height: 10 }} />;

  it("keeps the center in the middle when the sides differ", async () => {
    const screen = await render(
      wide(<Bar start={block(40)} center={block(100)} end={block(180)} />),
    );
    const bar = screen.container.querySelector(".uiux-bar") as HTMLElement;
    const center = box(part(bar, "center"));
    expect(center.left + center.width / 2 - box(bar).left).toBeCloseTo(300, 1);
    expect(box(bar).right - box(part(bar, "end").firstElementChild as Element).right).toBe(8);
  });

  it("keeps a title in the middle, and texts beside each other at their own width", async () => {
    const screen = await render(
      wide(
        <Bar
          start={[<Text key="a" text="Ready" truncate />, <Text key="b" text="Line 4" truncate />]}
          center={<Text text="Title" truncate />}
          end={<Button label="Run" />}
        />,
      ),
    );
    const bar = screen.container.querySelector(".uiux-bar") as HTMLElement;
    const center = box(part(bar, "center"));
    expect(center.width).toBeLessThan(60);
    expect(center.left + center.width / 2 - box(bar).left).toBeCloseTo(300, 0);
    const [first, second] = [...part(bar, "start").children].map(box);
    expect((second?.left ?? 0) - (first?.right ?? 0)).toBeCloseTo(12, 0);
  });

  it("cuts a title that has too little room, and doesn't grow", async () => {
    const screen = await render(
      <div style={{ width: 200 }}>
        <Bar
          start={<Text text={"A long name ".repeat(8)} truncate />}
          end={<Button label="Run" />}
        />
      </div>,
    );
    const bar = screen.container.querySelector(".uiux-bar") as HTMLElement;
    const text = bar.querySelector(".uiux-text > [data-uiux-part]") as HTMLElement;
    expect(text.scrollWidth).toBeGreaterThan(text.clientWidth);
    expect(box(part(bar, "end")).right).toBeLessThanOrEqual(box(bar).right - 8);
    expect(box(bar).width).toBe(200);
  });

  it("gives the start the room a missing center and a short end leave", async () => {
    const screen = await render(wide(<Bar start={block(40)} end={block(60)} />));
    const bar = screen.container.querySelector(".uiux-bar") as HTMLElement;
    expect(part(bar, "center")).toBeNull();
    expect(box(part(bar, "end")).width).toBe(60);
    expect(box(part(bar, "start")).width).toBeGreaterThan(500);
  });

  it("is as high as a status bar, a panel's bar and a title bar", async () => {
    const heights: number[] = [];
    for (const size of ["sm", "md", "lg"] as const) {
      const screen = await render(
        <div data-uiux-density="compact">
          <Bar size={size} start={<Text text="Ready" size="sm" />} />
        </div>,
      );
      heights.push(box(screen.container.querySelector(".uiux-bar") as Element).height);
      await screen.unmount();
    }
    expect(heights).toEqual([22, 32, 40]);
  });
});
