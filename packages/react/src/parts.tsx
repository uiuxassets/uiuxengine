import {
  type DesignContext,
  type DesignDefinition,
  type DesignNode,
  type IconNode,
  isNodeVisible,
} from "@uiuxengine/core";
import type { ReactNode } from "react";

export interface PartContent {
  text: (prop: string) => ReactNode;
  icon: (node: IconNode) => ReactNode;
}

function renderNode(node: DesignNode, context: DesignContext, content: PartContent): ReactNode {
  if (!isNodeVisible(node, context)) return null;
  const children =
    node.kind === "frame"
      ? node.children.map((child) => renderNode(child, context, content))
      : node.kind === "text"
        ? content.text(node.content.prop)
        : content.icon(node);
  return (
    <span key={node.id} data-part={node.id}>
      {children}
    </span>
  );
}

/**
 * Renders the children of a design's root in definition order, as `data-part` spans the generated
 * CSS targets. The component renders the root element itself.
 */
export function renderParts(
  design: DesignDefinition,
  context: DesignContext,
  content: PartContent,
): ReactNode[] {
  return design.root.children.map((node) => renderNode(node, context, content));
}
