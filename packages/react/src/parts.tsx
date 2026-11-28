import {
  type DesignContext,
  type DesignDefinition,
  type DesignNode,
  type IconNode,
  instanceProps,
  isContentItem,
  isNodeVisible,
  slotItems,
} from "@uiuxengine/core";
import { Fragment, type ReactNode } from "react";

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
    part?: { "data-part": string },
  ) => ReactNode;
}

function renderComponent(
  content: PartContent,
  id: string,
  props: Record<string, unknown>,
  part?: { "data-part": string },
): ReactNode {
  if (!content.component) throw new Error(`Rendering "${id}" needs a component renderer.`);
  return content.component(id, props, part);
}

function renderNode(node: DesignNode, context: DesignContext, content: PartContent): ReactNode {
  if (!isNodeVisible(node, context)) return null;
  if (node.kind === "instance") {
    return (
      <Fragment key={node.id}>
        {renderComponent(content, node.component, instanceProps(node, context.props), {
          "data-part": node.id,
        })}
      </Fragment>
    );
  }
  let children: ReactNode;
  if (node.kind === "frame")
    children = node.children.map((child) => renderNode(child, context, content));
  else if (node.kind === "text") children = content.text(node.content.prop);
  else if (node.kind === "icon") children = content.icon(node);
  else {
    children = slotItems(context.props[node.source.slot]).map((item, index) => (
      // biome-ignore lint/suspicious/noArrayIndexKey: slot items have no identity of their own.
      <Fragment key={index}>
        {isContentItem(item)
          ? renderComponent(content, item.component, { ...item.props })
          : (item as ReactNode)}
      </Fragment>
    ));
  }
  return (
    <span key={node.id} data-part={node.id}>
      {children}
    </span>
  );
}

/**
 * Renders the children of a design's root in definition order, as `data-part` spans the generated
 * CSS targets. The component renders the root element itself. Owned instances and slot items
 * render through `content.component`; core resolves their props.
 */
export function renderParts(
  design: DesignDefinition,
  context: DesignContext,
  content: PartContent,
): ReactNode[] {
  return design.root.children.map((node) => renderNode(node, context, content));
}
