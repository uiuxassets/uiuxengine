import {
  type DesignContext,
  type DesignDefinition,
  type DesignNode,
  type IconNode,
  instanceProps,
  isContentItem,
  isNodeVisible,
  itemProps,
  slotItems,
  type TextNode,
} from "@uiuxengine/core";
import { createElement, Fragment, type ReactNode } from "react";

export interface PartContent {
  text: (prop: string) => ReactNode;
  icon: (node: IconNode) => ReactNode;
  /**
   * Renders another component by contract id, for owned instances and for slot items given as
   * data (`{ component, props }`). An owned instance passes `part`, which goes on its root element.
   */
  component?: (
    id: string,
    props: Record<string, unknown>,
    part?: { "data-uiux-part": string },
  ) => ReactNode;
  /**
   * The content of a text part that shows derived text, such as a select's chosen option.
   * Defaults to the text of its `empty` prop.
   */
  derivedText?: (node: TextNode) => ReactNode;
  /** A slot item's key, when it has one. Items without one are keyed by position. */
  itemKey?: (item: unknown, index: number) => string | undefined;
}

/**
 * What a component puts on one of its parts: the element to render instead of a `span`, and its
 * attributes, handlers and ref. The design still decides the part's layout and style. On an owned
 * instance, `props` are merged into the instance's props, which put them on its root element.
 */
export interface PartBinding {
  /** The element to render the part as, a `span` when unset. Not used for an owned instance. */
  element?: string | undefined;
  props?: Record<string, unknown>;
  /** Rendered after a frame's children: the semantic part that covers it (ADR 0047). */
  after?: ReactNode;
}

export type PartBindings = Readonly<Record<string, PartBinding>>;

function renderComponent(
  content: PartContent,
  id: string,
  props: Record<string, unknown>,
  part?: { "data-uiux-part": string },
): ReactNode {
  if (!content.component) throw new Error(`Rendering "${id}" needs a component renderer.`);
  return content.component(id, props, part);
}

function textContent(node: TextNode, content: PartContent): ReactNode {
  if ("prop" in node.content) return content.text(node.content.prop);
  if (content.derivedText) return content.derivedText(node);
  const { empty } = node.content.selectedText;
  return empty === undefined ? null : content.text(empty);
}

function renderNode(
  node: DesignNode,
  context: DesignContext,
  content: PartContent,
  bindings: PartBindings,
): ReactNode {
  if (!isNodeVisible(node, context)) return null;
  if (node.kind === "instance") {
    const props = { ...instanceProps(node, context.props), ...bindings[node.id]?.props };
    return (
      <Fragment key={node.id}>
        {renderComponent(content, node.component, props, { "data-uiux-part": node.id })}
      </Fragment>
    );
  }
  let children: ReactNode;
  if (node.kind === "frame") {
    const after = bindings[node.id]?.after;
    children = node.children.map((child) => renderNode(child, context, content, bindings));
    if (after !== undefined) children = [...children, <Fragment key="#after">{after}</Fragment>];
  } else if (node.kind === "text") children = textContent(node, content);
  else if (node.kind === "icon") children = content.icon(node);
  else {
    const slot = node;
    children = slotItems(context.props[node.source.slot]).map((item, index) => {
      const key = content.itemKey?.(item, index);
      return (
        <Fragment key={key === undefined ? `#${index}` : `=${key}`}>
          {isContentItem(item)
            ? renderComponent(content, item.component, itemProps(slot, item, context.props))
            : (item as ReactNode)}
        </Fragment>
      );
    });
  }
  const binding = bindings[node.id];
  return createElement(
    binding?.element ?? "span",
    { ...binding?.props, key: node.id, "data-uiux-part": node.id },
    children,
  );
}

/**
 * Renders the children of a design's root in definition order, as `data-uiux-part` spans the generated
 * CSS targets. The component renders the root element itself. Owned instances and slot items
 * render through `content.component`; core resolves their props. `bindings` give parts their own
 * element, attributes, handlers and refs, and owned instances extra props.
 */
export function renderParts(
  design: DesignDefinition,
  context: DesignContext,
  content: PartContent,
  bindings: PartBindings = {},
): ReactNode[] {
  return design.root.children.map((node) => renderNode(node, context, content, bindings));
}
