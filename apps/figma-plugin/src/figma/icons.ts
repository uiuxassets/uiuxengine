import {
  type IconIdentity,
  type IconKeyMap,
  iconComponentKey,
  iconVariantId,
  normalizeIconName,
  normalizeVariantName,
  reverseIconKeys,
} from "../plan/index.ts";
import { NAMESPACE } from "./read.ts";

const FALLBACK_FRAME = "Engine fallback icons";

function fallbackIdentity(component: ComponentNode): IconIdentity | undefined {
  const raw = component.getSharedPluginData(NAMESPACE, "icon");
  if (!raw) return undefined;
  const [id, style, weight] = raw.split("/");
  return id && style && weight ? { id, style, weight } : undefined;
}

/** Maps a component back to the icon it represents: a library icon, or an SVG fallback. */
export function createIconIdentifier(keys: IconKeyMap) {
  const reverse = reverseIconKeys(keys);
  return (component: ComponentNode): IconIdentity | undefined =>
    reverse.get(component.key) ?? fallbackIdentity(component);
}

export function missingIconKeys(icons: IconIdentity[], keys: IconKeyMap): IconIdentity[] {
  return icons.filter((icon) => !iconComponentKey(keys, icon));
}

async function fallbackFrame(page: PageNode): Promise<FrameNode> {
  await page.loadAsync();
  const existing = page.children.find(
    (child): child is FrameNode =>
      child.type === "FRAME" && child.getSharedPluginData(NAMESPACE, "role") === "fallback-icons",
  );
  if (existing) return existing;
  const frame = figma.createFrame();
  frame.name = FALLBACK_FRAME;
  frame.setSharedPluginData(NAMESPACE, "role", "fallback-icons");
  frame.layoutMode = "HORIZONTAL";
  frame.itemSpacing = 16;
  frame.paddingLeft = frame.paddingRight = frame.paddingTop = frame.paddingBottom = 16;
  frame.layoutSizingHorizontal = "HUG";
  frame.layoutSizingVertical = "HUG";
  frame.y = -200;
  page.appendChild(frame);
  return frame;
}

/**
 * Resolves every icon the plan uses to a component: imported from the UI/UX Icons library by key,
 * or, when there is no key, a local component made from the published SVG and listed in the report.
 */
export async function prepareIcons(
  icons: IconIdentity[],
  keys: IconKeyMap,
  svgs: Record<string, string>,
  page: PageNode,
): Promise<{ components: Map<string, ComponentNode>; fallback: string[]; errors: string[] }> {
  const components = new Map<string, ComponentNode>();
  const fallback: string[] = [];
  const errors: string[] = [];
  const existingFallbacks = new Map<string, ComponentNode>();
  for (const node of figma.root.findAllWithCriteria({
    types: ["COMPONENT"],
    sharedPluginData: { namespace: NAMESPACE, keys: ["icon"] },
  })) {
    existingFallbacks.set(node.getSharedPluginData(NAMESPACE, "icon"), node);
  }

  for (const icon of icons) {
    const id = iconVariantId(icon);
    const key = iconComponentKey(keys, icon);
    if (key) {
      try {
        components.set(id, await figma.importComponentByKeyAsync(key));
        continue;
      } catch (error) {
        errors.push(`Couldn't import "${icon.id}" from the UI/UX Icons library: ${String(error)}`);
      }
    }
    let component = existingFallbacks.get(id);
    if (!component) {
      const svg = svgs[id];
      if (!svg) {
        errors.push(`No library key or SVG for icon "${icon.id}" (${icon.style}, ${icon.weight}).`);
        continue;
      }
      const frame = figma.createNodeFromSvg(svg);
      component = figma.createComponentFromNode(frame);
      component.name = `${icon.id} / ${icon.style}-${icon.weight}`;
      component.setSharedPluginData(NAMESPACE, "icon", id);
      (await fallbackFrame(page)).appendChild(component);
    }
    fallback.push(icon.id);
    components.set(id, component);
  }
  return { components, fallback, errors };
}

/** Run inside the UI/UX Icons library file: records the component key of every icon variant. */
export async function captureIconKeys(): Promise<IconKeyMap> {
  await figma.loadAllPagesAsync();
  const icons: IconKeyMap["icons"] = {};
  for (const set of figma.root.findAllWithCriteria({ types: ["COMPONENT_SET"] })) {
    const variants: Record<string, string> = {};
    for (const child of set.children) {
      if (child.type === "COMPONENT") variants[normalizeVariantName(child.name)] = child.key;
    }
    if (Object.keys(variants).length > 0)
      icons[normalizeIconName(set.name)] = { set: set.key, variants };
  }
  return { source: figma.root.name, capturedAt: new Date().toISOString(), icons };
}
