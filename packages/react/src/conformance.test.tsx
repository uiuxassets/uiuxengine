import "../styles.css";
import { components } from "@uiuxengine/components";
import {
  applyDefaults,
  ariaAttributes,
  type ComponentContract,
  componentClass,
  type DesignDefinition,
  type DesignNode,
  type Dimension,
  dataAttributes,
  defineContract,
  defineDesign,
  isContentItem,
  isNodeVisible,
  partAriaAttributes,
  previewCases,
  prop,
  type ResolvedFrame,
  type ResolvedNode,
  resolveDesign,
  slotItems,
  textContentProp,
} from "@uiuxengine/core";
import { emitCSS } from "@uiuxengine/core/css";
import { fixtures } from "@uiuxengine/fixtures";
import { blocks } from "@uiuxengine/registry";
import {
  type ColorValue,
  collections,
  createTokenResolver,
  cssVar,
  type ModeSelection,
  token,
} from "@uiuxengine/tokens";
import axe from "axe-core";
import { type ComponentType, type CSSProperties, type ReactNode, useId } from "react";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { commands } from "vitest/browser";
import { render } from "vitest-browser-react";
import { IconCatalogProvider, type IconSource, useIconRenderer } from "./icons.tsx";
import { renderParts } from "./parts.tsx";
import { eventProp, reactComponents } from "./registry.ts";
import { Tab, TabList, Tabs } from "./tabs.tsx";
import { useComponent } from "./use-component.ts";

type AnyProps = Record<string, unknown>;

interface Definition {
  contract: ComponentContract;
  design: DesignDefinition;
}

/**
 * A minimal component for a definition that does not ship, built the way every Engine component
 * is. Data attributes pass through to the root, as they do on shipped components.
 */
function Fixture({
  definition: { contract, design },
  ...rest
}: AnyProps & { definition: Definition }) {
  const Root = (contract.semantics.nativeElement ?? "div") as "div";
  const renderIcon = useIconRenderer();
  const attributes = Object.fromEntries(
    Object.entries(rest).filter(([name]) => name.startsWith("data-")),
  );
  const input = Object.fromEntries(
    Object.entries(rest).filter(([name]) => !name.startsWith("data-")),
  );
  const { props, rootProps } = useComponent(
    contract,
    design,
    input as Parameters<typeof useComponent<ComponentContract>>[2],
  );
  const values = props as AnyProps;
  const baseId = useId();
  const partId = (part: string) => `${baseId}-${part}`;
  const bindings = Object.fromEntries(
    Object.entries(contract.semantics.parts ?? {}).map(([part, semantics]) => [
      part,
      {
        element: semantics.nativeElement,
        props: { id: partId(part), ...partAriaAttributes(contract, part, { props, id: partId }) },
      },
    ]),
  );
  return (
    <Root {...rootProps} {...attributes}>
      {renderParts(
        design,
        { props: values },
        {
          text: (prop) => String(values[prop] ?? ""),
          icon: (node) =>
            renderIcon(
              "slot" in node.source ? (values[node.source.slot] as IconSource) : node.source.icon,
            ),
          component: (id, childProps, part) => {
            const entry = entryById().get(id);
            if (!entry) throw new Error(`No component "${id}"`);
            const { component: Child, fixed } = entry;
            return <Child {...childProps} {...fixed} {...part} />;
          },
        },
        bindings,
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
  ...[...fixtures, ...blocks.map(({ contract, design }) => ({ contract, design }))].map(
    (definition) => ({
      ...definition,
      component: Fixture as ComponentType<AnyProps>,
      fixed: { definition },
    }),
  ),
];

function entryById(): Map<string, Entry> {
  return new Map(entries.map((entry) => [entry.contract.id, entry]));
}

/**
 * Props as a component receives them: content slot items given as data become elements, as the
 * spec renderer passes them. Fixtures render data items themselves.
 */
function asElements(entry: Entry, props: AnyProps): AnyProps {
  if (entry.fixed) return props;
  const result = { ...props };
  for (const [name, def] of Object.entries(entry.contract.slots ?? {})) {
    if (def.kind !== "content" || props[name] === undefined) continue;
    const elements = slotItems(props[name]).map((item, index) => {
      if (!isContentItem(item)) return item;
      const child = entryById().get(item.component);
      if (!child) throw new Error(`No component "${item.component}"`);
      const { component: Child, fixed } = child;
      // biome-ignore lint/suspicious/noArrayIndexKey: placeholder items are static
      return <Child key={index} {...asElements(child, item.props ?? {})} {...fixed} />;
    });
    result[name] = def.multiple ? elements : elements[0];
  }
  return result;
}

const rootClasses = entries.map(({ contract }) => componentClass(contract));

/** Whether an element is the root of a component, as owned instances and slot items are. */
function isComponentRoot(element: Element): boolean {
  return rootClasses.some((name) => element.classList.contains(name));
}

/** The parts of the component at `root`, without the parts of the components it contains. */
function ownParts(root: HTMLElement): HTMLElement[] {
  return [...root.querySelectorAll<HTMLElement>("[data-uiux-part]")].filter((part) => {
    for (
      let parent = part.parentElement;
      parent && parent !== root;
      parent = parent.parentElement
    ) {
      if (isComponentRoot(parent)) return false;
    }
    return true;
  });
}

const fixtureStyle = document.createElement("style");
beforeAll(() => {
  fixtureStyle.textContent = [...fixtures, ...blocks]
    .map(({ contract, design }) => emitCSS(contract, design, collections))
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
    if (!isNodeVisible(node, { props })) return [];
    return [node, ...(node.kind === "frame" ? visibleParts(node.children, props) : [])];
  });
}

function cssLength(value: Dimension): string {
  return typeof value === "number" ? `${value}px` : `var(${cssVar(value.token)})`;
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
function fillGap(
  element: HTMLElement,
  axis: "width" | "height",
  parent: Pick<ResolvedFrame, "layout">,
): number {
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
  // Adding 0 makes a rounded -0 a 0, which `toBe` tells apart.
  if (!alongDirection) return Math.round(content - size(element)) + 0;
  // A status placed over the component takes no room in it.
  const children = [...container.children].filter(
    (child) => getComputedStyle(child).position !== "absolute",
  );
  const gap = Number.parseFloat(horizontal ? style.columnGap : style.rowGap) || 0;
  const used = children.reduce((sum, child) => sum + size(child), 0) + gap * (children.length - 1);
  return Math.round(content - used) + 0;
}

/** Every transition and animation under an element, its pseudo-elements included. */
function motionIn(root: Element): { part: string; kind: string; seconds: number }[] {
  return [...root.querySelectorAll<Element>("*")].flatMap((element) =>
    [undefined, "::before"].flatMap((pseudo) => {
      const style = getComputedStyle(element, pseudo);
      const part = element.closest<HTMLElement>("[data-uiux-part]")?.dataset.uiuxPart ?? "root";
      const longest = (durations: string) =>
        Math.max(...durations.split(",").map((duration) => Number.parseFloat(duration)));
      const animation = style.animationName === "none" ? 0 : longest(style.animationDuration);
      return [
        { part, kind: "transition", seconds: longest(style.transitionDuration) },
        { part, kind: "animation", seconds: animation },
      ].filter(({ seconds }) => seconds > 0);
    }),
  );
}

/** Shipped components with nothing that moves, in them or in the components they contain. */
const STILL = new Set([
  "uiux.panel",
  "uiux.badge",
  "uiux.heading",
  "uiux.menu-item",
  "uiux.option",
  "uiux.search-field",
  "uiux.search-item",
  "uiux.search-list",
  "uiux.text",
]);

/** What the browser computes for a declaration, for comparing literal values with tokens. */
function computed(
  property: "boxShadow" | "fontFamily" | "outlineWidth" | "outlineOffset" | "paddingInlineStart",
  value: string,
  within: Element,
): string {
  const probe = document.createElement("span");
  probe.style.outlineStyle = "solid";
  probe.style[property] = value;
  within.append(probe);
  const result = getComputedStyle(probe)[property];
  probe.remove();
  return result;
}

describe("composite tokens in React", () => {
  const card = fixtures.find((definition) => definition.contract.id === "fixture.card");
  if (!card) throw new Error("No card fixture");
  const resolver = createTokenResolver(collections);
  const rgba = ({ components, alpha }: ColorValue) =>
    `rgb(${components.map((channel) => Math.round(channel * 255)).join(" ")} / ${alpha})`;
  const px = (path: string, modes: ModeSelection) =>
    (resolver.resolve(path, modes).value as { value: number }).value;

  for (const colorMode of ["light", "dark"]) {
    for (const density of ["compact", "standard", "comfortable"]) {
      it(`follow data-uiux-color-mode="${colorMode}" and data-uiux-density="${density}"`, async () => {
        const modes = { "color-mode": colorMode, density };
        const screen = await render(
          <div data-uiux-color-mode={colorMode} data-uiux-density={density}>
            <Fixture definition={card} title="Title" description="Text" />
            <Fixture definition={card} title="Title" selected />
          </div>,
        );
        const [root, selected] = screen.container.querySelectorAll<HTMLElement>(".fixture-card");
        const title = root?.querySelector<HTMLElement>('[data-uiux-part="title"]');
        const description = root?.querySelector<HTMLElement>('[data-uiux-part="description"]');
        if (!root || !title || !description) throw new Error("Card didn't render");

        for (const [element, path] of [
          [title, "text.control.md"],
          [description, "text.body.md"],
        ] as const) {
          const resolved = resolver.resolveComposite(path, modes);
          if (resolved.type !== "typography") throw new Error(`${path} isn't typography`);
          const style = getComputedStyle(element);
          expect(style.fontSize, path).toBe(`${resolved.value.fontSize}px`);
          expect(style.lineHeight, path).toBe(`${resolved.value.lineHeight}px`);
          expect(style.fontWeight, path).toBe(String(resolved.value.fontWeight));
          const families = resolved.value.fontFamily
            .map((family) => (/\s/.test(family) ? `"${family}"` : family))
            .join(", ");
          expect(style.fontFamily, path).toBe(computed("fontFamily", families, root));
        }

        const shadow = resolver.resolveComposite("shadow.raised", modes);
        if (shadow.type !== "shadow") throw new Error("shadow.raised isn't a shadow");
        const layers = shadow.value.map(
          (layer) =>
            `${layer.offsetX}px ${layer.offsetY}px ${layer.blur}px ${layer.spread}px ${rgba(layer.color)}`,
        );
        const stroke = (color: string) =>
          `inset 0 0 0 ${px("stroke.control", modes)}px ${rgba(
            resolver.resolve(color, modes).value as ColorValue,
          )}`;
        expect(getComputedStyle(root).boxShadow).toBe(
          computed("boxShadow", [...layers, stroke("color.border.default")].join(", "), root),
        );
        // The selected rule changes only the stroke; the shadow stays.
        expect(selected && getComputedStyle(selected).boxShadow).toBe(
          computed("boxShadow", [...layers, stroke("color.focus.ring")].join(", "), root),
        );
      });
    }
  }
});

describe.each(entries)("$contract.id in React", (entry) => {
  const { contract, design, component: Component, fixed } = entry;
  const cases = previewCases(contract, design);
  // Options, menu items and tabs only make sense inside a listbox, a menu or a tab list.
  const owners: Record<string, Record<string, string>> = {
    option: { role: "listbox", "aria-label": "Options" },
    menuitem: { role: "menu", "aria-label": "Commands" },
    tab: { role: "tablist", "aria-label": "Views" },
  };
  const container = owners[contract.semantics.role] ?? {};
  // A tab panel is one only inside Tabs with a tab list, which comes after it in its case. An
  // inline link is one only inside a sentence, which exempts it from the target size.
  const within = (props: AnyProps, element: ReactNode): ReactNode =>
    contract.id === "uiux.link" && props.inline === true ? (
      <>Read the {element} first.</>
    ) : contract.id === "uiux.tab-panel" ? (
      <Tabs value={String(props.value)}>
        {element}
        <TabList accessibleLabel="Views">
          <Tab value={String(props.value)} label="View" />
        </TabList>
      </Tabs>
    ) : (
      element
    );

  it("shows forced states without firing events, opening a popover or moving focus", async () => {
    const handlers = Object.fromEntries(
      Object.keys(contract.events ?? {}).map((event) => [eventProp(event), vi.fn()]),
    );
    const before = document.activeElement;
    await render(
      <IconCatalogProvider resolve={() => <svg viewBox="0 0 16 16" aria-hidden="true" />}>
        {cases.map((preview, index) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: the case list is static
          <div key={index} {...container}>
            {within(
              preview.props,
              <Component
                {...asElements(entry, preview.props)}
                {...fixed}
                {...handlers}
                {...preview.forced}
              />,
            )}
          </div>
        ))}
      </IconCatalogProvider>,
    );
    await new Promise((resolve) => setTimeout(resolve, 50));
    for (const [name, handler] of Object.entries(handlers)) {
      expect(handler, name).not.toHaveBeenCalled();
    }
    expect(document.querySelector(":popover-open")).toBeNull();
    expect(document.activeElement).toBe(before);
  });

  it("moves for as long as the theme says, and not at all when motion is reduced", async () => {
    const long = { "--uiux-duration-feedback": "5s", "--uiux-duration-movement": "5s" };
    const screen = await render(
      <IconCatalogProvider resolve={() => <svg viewBox="0 0 16 16" aria-hidden="true" />}>
        <div style={long as CSSProperties}>
          {cases.map((preview, index) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: the case list is static
            <div key={index} {...container}>
              {within(
                preview.props,
                <Component {...asElements(entry, preview.props)} {...fixed} {...preview.forced} />,
              )}
            </div>
          ))}
        </div>
      </IconCatalogProvider>,
    );
    const transitions = motionIn(screen.container).filter(({ kind }) => kind === "transition");
    if (components.some((shipped) => shipped.contract.id === contract.id)) {
      expect(transitions.length > 0).toBe(!STILL.has(contract.id));
    }
    expect(transitions.filter(({ seconds }) => seconds !== 5)).toEqual([]);
    await commands.emulateMedia({ reducedMotion: "reduce" });
    try {
      // Button's spinner still signals progress, slower.
      const slow = { part: "spinner", kind: "animation", seconds: 2.4 };
      const left = motionIn(screen.container);
      expect(left.filter((motion) => JSON.stringify(motion) !== JSON.stringify(slow))).toEqual([]);
      if (contract.id === "uiux.button") expect(left).toContainEqual(slow);
    } finally {
      await commands.emulateMedia({ reducedMotion: null });
    }
  });

  for (const colorMode of ["light", "dark"]) {
    it(`renders every preview case in ${colorMode} as designed, with no axe violations`, async () => {
      const error = vi.spyOn(console, "error");
      const warn = vi.spyOn(console, "warn");
      const screen = await render(
        <IconCatalogProvider
          resolve={(ref) => <svg data-icon={ref.id} viewBox="0 0 16 16" aria-hidden="true" />}
        >
          {/* The pointer stays where an earlier test file left it, and mustn't hover a case. */}
          <div
            data-uiux-color-mode={colorMode}
            style={{
              background: "var(--uiux-color-bg-canvas)",
              color: "var(--uiux-color-fg-default)",
              padding: 16,
              pointerEvents: "none",
            }}
          >
            {cases.map((preview, index) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: the case list is static
              <div key={index} data-case={index} {...container}>
                {within(
                  preview.props,
                  <Component
                    {...asElements(entry, preview.props)}
                    {...fixed}
                    {...preview.forced}
                  />,
                )}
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
          // The host decides a heading's element (ADR 0064).
          const element = contract.semantics.role === "heading" ? /^h[2-6]$/ : undefined;
          expect(root.tagName.toLowerCase(), name).toMatch(
            element ?? new RegExp(`^${contract.semantics.nativeElement}$`),
          );
        }
        expect(root.classList.contains(componentClass(contract)), name).toBe(true);
        for (const [attribute, value] of Object.entries(dataAttributes(design, props))) {
          expect(root.getAttribute(attribute), `${name} ${attribute}`).toBe(value);
        }
        for (const [attribute, value] of Object.entries(preview.forced)) {
          expect(root.getAttribute(attribute), `${name} ${attribute}`).toBe(value);
        }
        const aria = ariaAttributes(contract, props);
        for (const attribute of ["role", ...Object.values(contract.semantics.states ?? {})]) {
          expect(root.getAttribute(attribute), `${name} ${attribute}`).toBe(
            aria[attribute] ?? null,
          );
        }

        const expected = visibleParts(design.root.children, props);
        const covering = new Map(
          Object.entries(contract.semantics.parts ?? {}).flatMap(([id, { covers }]) =>
            covers === undefined ? [] : [[id, covers] as const],
          ),
        );
        const all = ownParts(root);
        const rendered = all.filter((part) => !covering.has(part.dataset.uiuxPart ?? ""));
        for (const [id, covers] of covering) {
          const part = all.find((candidate) => candidate.dataset.uiuxPart === id);
          const frame = part?.parentElement;
          if (covers === "root") expect(frame, `${name} ${id} inside the root`).toBe(root);
          else expect(frame?.dataset.uiuxPart, `${name} ${id} inside ${covers}`).toBe(covers);
          expect(frame?.lastElementChild, `${name} ${id} last in ${covers}`).toBe(part);
        }
        expect(
          rendered.map((part) => part.dataset.uiuxPart),
          name,
        ).toEqual(expected.map((node) => node.id));
        expected.forEach((node, position) => {
          const part = rendered[position];
          if (node.kind === "text") {
            const shown = textContentProp(node);
            // A text part on a native text control shows its text as the placeholder.
            const text =
              part instanceof HTMLInputElement || part instanceof HTMLTextAreaElement
                ? part.placeholder
                : part?.textContent;
            expect(text, `${name} ${node.id}`).toBe(
              shown === undefined ? "" : String(props[shown]),
            );
          }
          if (node.kind === "icon") {
            expect(part?.querySelector("svg"), `${name} ${node.id}`).not.toBeNull();
          }
          if (node.kind === "instance") {
            const child = entryById().get(node.component);
            if (!child) throw new Error(`No component "${node.component}"`);
            expect(part?.classList.contains(componentClass(child.contract)), node.id).toBe(true);
          }
          if (node.kind === "slot") {
            const items = slotItems(props[node.source.slot]);
            expect(part?.children.length, `${name} ${node.id} items`).toBe(items.length);
            for (const item of part?.children ?? []) {
              expect(isComponentRoot(item), `${name} ${node.id} item`).toBe(true);
            }
          }
        });
        const partOf = new Map(all.map((part) => [part.dataset.uiuxPart, part]));
        for (const [id, semantics] of Object.entries(contract.semantics.parts ?? {})) {
          const part = partOf.get(id);
          if (semantics.nativeElement) {
            expect(part?.tagName.toLowerCase(), `${name} ${id}`).toBe(semantics.nativeElement);
          }
          const expected = partAriaAttributes(contract, id, {
            props,
            id: (other) => partOf.get(other)?.id ?? "",
          });
          for (const [attribute, value] of Object.entries(expected)) {
            expect(part?.getAttribute(attribute), `${name} ${id} ${attribute}`).toBe(value);
          }
        }

        const resolved = resolveDesign(design, {
          props,
          states: preview.states,
        });
        const visit = (node: ResolvedNode, element: HTMLElement, parent?: ResolvedFrame) => {
          const label = `${name} ${node.id}`;
          const style = getComputedStyle(element);
          if (node.kind === "frame" && node.overlay) {
            const { overlay } = node;
            const dimension = Object.entries(design.states).find(
              ([, candidate]) => candidate.kind === "state" && candidate.state === overlay.open,
            )?.[0];
            const open = dimension !== undefined && preview.states[dimension] === true;
            expect(style.display === "none", `${label} hidden while closed`).toBe(!open);
            if (!open) return;
          }
          if (node.kind === "instance" || node.kind === "slot") {
            const sizing = node.kind === "instance" ? (node.layout ?? {}) : node.layout;
            for (const axis of ["width", "height"] as const) {
              if (parent && sizing[axis] === "fill") {
                expect(fillGap(element, axis, parent), `${label} fills its parent's ${axis}`).toBe(
                  0,
                );
              }
              if (node.kind === "slot" && node.items?.[axis] === "fill") {
                for (const item of element.children) {
                  expect(
                    fillGap(item as HTMLElement, axis, node),
                    `${label} item fills the slot's ${axis}`,
                  ).toBe(0);
                }
              }
            }
          } else if (node.kind === "frame") {
            if (node.style.fill) {
              expect(style.backgroundColor, `${label} fill`).toBe(
                colorOf(cssVar(node.style.fill.token), root),
              );
            }
            const { padding } = node.layout;
            for (const [side, value] of [
              ["Start", padding?.start ?? padding?.x],
              ["End", padding?.end ?? padding?.x],
            ] as const) {
              if (value === undefined) continue;
              expect(style[`paddingInline${side}`], `${label} padding ${side}`).toBe(
                computed("paddingInlineStart", cssLength(value), root),
              );
            }
            const { ring } = node.style;
            if (ring === "none") expect(style.outlineStyle, `${label} ring`).toBe("none");
            else if (ring) {
              expect(style.outlineStyle, `${label} ring`).toBe("solid");
              expect(style.outlineColor, `${label} ring color`).toBe(
                colorOf(cssVar(ring.color.token), root),
              );
              expect(style.outlineWidth, `${label} ring width`).toBe(
                computed("outlineWidth", cssLength(ring.width), root),
              );
              expect(style.outlineOffset, `${label} ring offset`).toBe(
                computed("outlineOffset", cssLength(ring.offset ?? 0), root),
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
              const childElement = partOf.get(child.id);
              if (childElement) visit(child, childElement, node);
            }
          } else {
            if (node.kind === "text") {
              const layout = node.layout ?? {};
              const wraps = layout.wrap === "words";
              // A text in an inline parent flows and wraps with the sentence around it.
              const flows =
                element.parentElement !== null &&
                getComputedStyle(element.parentElement).display === "inline";
              if (!flows) {
                // A textarea and a code block keep the line breaks in their text.
                const wrapping = wraps ? ["normal", "pre-wrap"] : ["nowrap", "pre"];
                expect(wrapping, `${label} wrap`).toContain(style.whiteSpace);
              }
              if (layout.truncate === "end") {
                // Chromium clips an input's overflow with an important rule of its own.
                const clips = element instanceof HTMLInputElement ? ["hidden", "clip"] : ["hidden"];
                expect(clips, `${label} truncate`).toContain(style.overflow);
                expect(style.textOverflow, `${label} truncate`).toBe("ellipsis");
              }
              if (wraps && layout.maxLines !== undefined) {
                expect(style.webkitLineClamp, `${label} lines`).toBe(String(layout.maxLines));
              }
              if (parent && layout.width === "fill") {
                expect(fillGap(element, "width", parent), `${label} fills its parent`).toBe(0);
              }
            }
            if (node.style.color) {
              expect(style.color, `${label} color`).toBe(
                colorOf(cssVar(node.style.color.token), root),
              );
            }
          }
        };
        visit(resolved, root);
      });

      const results = await axe.run(screen.container, {
        runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"] },
      });
      expect(results.violations.map(({ id, nodes }) => ({ id, nodes: nodes.length }))).toEqual([]);
      expect(error).not.toHaveBeenCalled();
      expect(warn).not.toHaveBeenCalled();
    });
  }
});

describe("text layout in React", () => {
  const card = fixtures.find((definition) => definition.contract.id === "fixture.card");
  const listItem = fixtures.find((definition) => definition.contract.id === "fixture.list-item");
  if (!card || !listItem) throw new Error("Missing fixtures");
  const long = Array.from({ length: 80 }, (_, index) => `word${index}`).join(" ");

  it("wraps the card's description at the card's width and stops at three lines", async () => {
    const screen = await render(
      <div data-uiux-color-mode="light" style={{ width: 600 }}>
        <Fixture definition={card} title="Title" description={long} />
      </div>,
    );
    const root = screen.container.querySelector<HTMLElement>(".fixture-card");
    const description = root?.querySelector<HTMLElement>('[data-uiux-part="description"]');
    if (!root || !description) throw new Error("Card didn't render");
    expect(root.getBoundingClientRect().width).toBe(320);
    const lineHeight = Number.parseFloat(getComputedStyle(description).lineHeight);
    expect(description.getBoundingClientRect().height).toBe(lineHeight * 3);
    expect(description.scrollHeight).toBeGreaterThan(description.clientHeight);
  });

  it("truncates a list item's label to one line inside its row", async () => {
    const screen = await render(
      <div data-uiux-color-mode="light" style={{ width: 240 }}>
        <Fixture definition={listItem} value="long" label={long} />
      </div>,
    );
    const root = screen.container.querySelector<HTMLElement>(".fixture-list-item");
    const label = root?.querySelector<HTMLElement>('[data-uiux-part="label"]');
    if (!root || !label) throw new Error("List item didn't render");
    const lineHeight = Number.parseFloat(getComputedStyle(label).lineHeight);
    expect(label.getBoundingClientRect().height).toBe(lineHeight);
    expect(label.scrollWidth).toBeGreaterThan(label.clientWidth);
    expect(label.getBoundingClientRect().right).toBeLessThanOrEqual(
      root.getBoundingClientRect().right,
    );
    expect(root.getBoundingClientRect().width).toBe(240);
  });
});

describe("composed CSS", () => {
  const listItem = fixtures.find((definition) => definition.contract.id === "fixture.list-item");
  if (!listItem) throw new Error("No list item fixture");
  // A parent whose parts share ids with the list item's, styled differently.
  const shell: Definition = {
    contract: defineContract({
      id: "fixture.shell",
      name: "shell",
      version: "0.0.0",
      props: { heading: prop.text({ required: true }) },
      semantics: { role: "generic", nativeElement: "div" },
    }),
    design: defineDesign({
      component: "fixture.shell",
      axes: [],
      states: {},
      root: {
        id: "root",
        kind: "frame",
        layout: {
          direction: "vertical",
          gap: 12,
          padding: { x: 24, y: 24 },
          width: { fixed: 480 },
        },
        style: { fill: token("color.bg.canvas") },
        children: [
          {
            id: "label",
            kind: "text",
            content: { prop: "heading" },
            placeholder: "Heading",
            style: { fontSize: 28, lineHeight: 36, color: token("color.fg.muted") },
          },
          {
            id: "text",
            kind: "frame",
            layout: { direction: "horizontal", gap: 30, padding: { x: 30, y: 30 } },
            style: { fill: token("color.border.default") },
            children: [],
          },
          {
            id: "item",
            kind: "instance",
            component: "fixture.list-item",
            props: { value: "inbox", label: "Inbox", detail: "12 unread" },
            layout: { width: "fill" },
          },
        ],
      },
      rules: [],
    }),
  };
  // Origins are computed from the size.
  const size = new Set([
    "width",
    "height",
    "inline-size",
    "block-size",
    "transform-origin",
    "perspective-origin",
  ]);
  const sizing = new Set([...size, "flex-grow", "flex-shrink", "flex-basis", "align-self"]);

  /** Computed styles of a component's root and parts, without the sizes a parent may set. */
  function styles(root: HTMLElement): Record<string, Record<string, string>> {
    const result: Record<string, Record<string, string>> = {};
    for (const [index, element] of [root, ...ownParts(root)].entries()) {
      const style = getComputedStyle(element);
      const values: Record<string, string> = {};
      for (const property of style) {
        if ((index === 0 ? sizing : size).has(property)) continue;
        values[property] = style.getPropertyValue(property);
      }
      result[index === 0 ? "root" : (element.dataset.uiuxPart ?? "")] = values;
    }
    return result;
  }

  it("styles a child inside a parent as it does on its own, apart from sizing", async () => {
    const style = document.createElement("style");
    style.textContent = emitCSS(shell.contract, shell.design, collections);
    document.head.append(style);
    try {
      const screen = await render(
        <IconCatalogProvider resolve={(ref) => <svg data-icon={ref.id} aria-hidden="true" />}>
          <div data-uiux-color-mode="light">
            <Fixture definition={shell} heading="Folders" />
            <Fixture definition={listItem} value="inbox" label="Inbox" detail="12 unread" />
          </div>
        </IconCatalogProvider>,
      );
      const [nested, alone] = screen.container.querySelectorAll<HTMLElement>(".fixture-list-item");
      if (!nested || !alone) throw new Error("List items didn't render");
      expect(nested.dataset.uiuxPart).toBe("item");
      expect(styles(nested)).toEqual(styles(alone));
      const shellRoot = screen.container.querySelector<HTMLElement>(".fixture-shell");
      const heading =
        shellRoot && ownParts(shellRoot).find((part) => part.dataset.uiuxPart === "label");
      expect(heading && getComputedStyle(heading).fontSize).toBe("28px");
      expect(nested.getBoundingClientRect().width).toBe(480 - 48);
    } finally {
      style.remove();
    }
  });
});
