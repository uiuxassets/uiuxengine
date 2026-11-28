import "../styles.css";
import { components } from "@uiuxengine/components";
import {
  applyDefaults,
  type ComponentContract,
  componentClass,
  type DesignDefinition,
  type DesignNode,
  dataAttributes,
  isNodeVisible,
  previewCases,
  type ResolvedFrame,
  type ResolvedNode,
  resolveDesign,
} from "@uiuxengine/core";
import { emitCSS } from "@uiuxengine/core/css";
import { fixtures } from "@uiuxengine/fixtures";
import { cssVar } from "@uiuxengine/tokens";
import axe from "axe-core";
import type { ComponentType } from "react";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { render } from "vitest-browser-react";
import { IconCatalogProvider, type IconSource, useIconRenderer } from "./icons.tsx";
import { renderParts } from "./parts.tsx";
import { reactComponents } from "./registry.ts";
import { useComponent } from "./use-component.ts";

type AnyProps = Record<string, unknown>;

interface Definition {
  contract: ComponentContract;
  design: DesignDefinition;
}

/** A minimal component for a definition that does not ship, built the way every Engine component is. */
function Fixture({
  definition: { contract, design },
  "data-state": state,
  ...input
}: AnyProps & { definition: Definition; "data-state"?: string }) {
  const Root = (contract.semantics.nativeElement ?? "div") as "div";
  const renderIcon = useIconRenderer();
  const { props, rootProps } = useComponent(
    contract,
    design,
    input as Parameters<typeof useComponent<ComponentContract>>[2],
  );
  const values = props as AnyProps;
  return (
    <Root {...rootProps} data-state={state}>
      {renderParts(
        design,
        { props: values, state: "default" },
        {
          text: (prop) => String(values[prop] ?? ""),
          icon: (node) =>
            renderIcon(
              "slot" in node.source ? (values[node.source.slot] as IconSource) : node.source.icon,
            ),
        },
      )}
    </Root>
  );
}

interface Entry extends Definition {
  component: ComponentType<AnyProps>;
  /** Props every case passes, on top of the preview props. */
  fixed?: AnyProps;
}

const entries: Entry[] = [
  ...reactComponents.map(({ contract, component }) => {
    const definition = components.find((candidate) => candidate.contract.id === contract.id);
    if (!definition) throw new Error(`No definition for ${contract.id}`);
    return { contract, design: definition.design, component };
  }),
  ...fixtures.map((definition) => ({
    ...definition,
    component: Fixture as ComponentType<AnyProps>,
    fixed: { definition },
  })),
];

const fixtureStyle = document.createElement("style");
beforeAll(() => {
  fixtureStyle.textContent = fixtures
    .map(({ contract, design }) => emitCSS(contract, design))
    .join("\n");
  document.head.append(fixtureStyle);
});
afterAll(() => fixtureStyle.remove());
afterEach(() => {
  vi.restoreAllMocks();
});

/** The parts a renderer must emit for these props, in document order. */
function visibleParts(nodes: readonly DesignNode[], props: Record<string, unknown>): DesignNode[] {
  return nodes.flatMap((node) => {
    if (!isNodeVisible(node, { props, state: "default" })) return [];
    return [node, ...(node.kind === "frame" ? visibleParts(node.children, props) : [])];
  });
}

/** Resolves a CSS variable in the context of an element to a computed background color. */
function colorOf(variable: string, within: Element) {
  const probe = document.createElement("span");
  probe.style.backgroundColor = `var(${variable})`;
  within.append(probe);
  const value = getComputedStyle(probe).backgroundColor;
  probe.remove();
  return value;
}

/**
 * How far, in whole pixels, a part that fills along an axis falls short of its parent's content
 * box. Across the parent's direction the part spans the content box; along it, the part takes the
 * room the other children and gaps leave.
 */
function fillGap(element: HTMLElement, axis: "width" | "height", parent: ResolvedFrame): number {
  const container = element.parentElement;
  if (!container) return Number.NaN;
  const style = getComputedStyle(container);
  const horizontal = axis === "width";
  const size = (target: Element) => target.getBoundingClientRect()[axis];
  const padding = horizontal
    ? Number.parseFloat(style.paddingLeft) + Number.parseFloat(style.paddingRight)
    : Number.parseFloat(style.paddingTop) + Number.parseFloat(style.paddingBottom);
  const content = size(container) - padding;
  const alongDirection = (parent.layout.direction === "horizontal") === horizontal;
  if (!alongDirection) return Math.round(content - size(element));
  const children = [...container.children];
  const gap = Number.parseFloat(horizontal ? style.columnGap : style.rowGap) || 0;
  const used = children.reduce((sum, child) => sum + size(child), 0) + gap * (children.length - 1);
  return Math.round(content - used);
}

describe.each(entries)(
  "$contract.id in React",
  ({ contract, design, component: Component, fixed }) => {
    const cases = previewCases(contract, design);

    for (const theme of ["light", "dark"]) {
      it(`renders every preview case in the ${theme} theme as designed, with no axe violations`, async () => {
        const error = vi.spyOn(console, "error");
        const warn = vi.spyOn(console, "warn");
        const screen = await render(
          <IconCatalogProvider
            resolve={(ref) => <svg data-icon={ref.id} viewBox="0 0 16 16" aria-hidden="true" />}
          >
            <div
              data-theme={theme}
              style={{ background: "var(--ue-color-bg-canvas)", padding: 16 }}
            >
              {cases.map((preview, index) => (
                // biome-ignore lint/suspicious/noArrayIndexKey: the case list is static
                <div key={index} data-case={index}>
                  <Component {...preview.props} {...fixed} data-state={preview.forcedState} />
                </div>
              ))}
            </div>
          </IconCatalogProvider>,
        );

        cases.forEach((preview, index) => {
          const name = `${JSON.stringify(preview.axes)} ${preview.state}`;
          const root = screen.container.querySelector(`[data-case="${index}"]`)?.firstElementChild;
          if (!(root instanceof HTMLElement)) throw new Error(`${name}: nothing rendered`);
          const props = applyDefaults(contract, preview.props);

          if (contract.semantics.nativeElement) {
            expect(root.tagName.toLowerCase(), name).toBe(contract.semantics.nativeElement);
          }
          expect(root.classList.contains(componentClass(contract)), name).toBe(true);
          for (const [attribute, value] of Object.entries(dataAttributes(design, props))) {
            expect(root.getAttribute(attribute), `${name} ${attribute}`).toBe(value);
          }
          if (preview.forcedState) expect(root.dataset.state, name).toBe(preview.forcedState);

          const expected = visibleParts(design.root.children, props);
          const rendered = [...root.querySelectorAll<HTMLElement>("[data-part]")];
          expect(
            rendered.map((part) => part.dataset.part),
            name,
          ).toEqual(expected.map((node) => node.id));
          expected.forEach((node, position) => {
            const part = rendered[position];
            if (node.kind === "text") {
              expect(part?.textContent, `${name} ${node.id}`).toBe(
                String(props[node.content.prop]),
              );
            }
            if (node.kind === "icon") {
              expect(part?.querySelector("svg"), `${name} ${node.id}`).not.toBeNull();
            }
          });

          const resolved = resolveDesign(design, { props, state: preview.state });
          const visit = (node: ResolvedNode, element: HTMLElement, parent?: ResolvedFrame) => {
            const label = `${name} ${node.id}`;
            const style = getComputedStyle(element);
            if (node.kind === "frame") {
              if (node.style.fill) {
                expect(style.backgroundColor, `${label} fill`).toBe(
                  colorOf(cssVar(node.style.fill.token), root),
                );
              }
              if (parent && element.parentElement) {
                for (const axis of ["width", "height"] as const) {
                  if (node.layout[axis] === "fill") {
                    expect(
                      fillGap(element, axis, parent),
                      `${label} fills its parent's ${axis}`,
                    ).toBe(0);
                  }
                }
              }
              for (const child of node.children) {
                const childElement = root.querySelector<HTMLElement>(`[data-part="${child.id}"]`);
                if (childElement) visit(child, childElement, node);
              }
            } else if (node.style.color) {
              expect(style.color, `${label} color`).toBe(
                colorOf(cssVar(node.style.color.token), root),
              );
            }
          };
          visit(resolved, root);
        });

        const results = await axe.run(screen.container, {
          runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"] },
        });
        expect(results.violations.map(({ id, nodes }) => ({ id, nodes: nodes.length }))).toEqual(
          [],
        );
        expect(error).not.toHaveBeenCalled();
        expect(warn).not.toHaveBeenCalled();
      });
    }
  },
);
