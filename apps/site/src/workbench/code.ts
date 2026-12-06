import type { SpecNode } from "./node.ts";

const pascal = (name: string) => name.charAt(0).toUpperCase() + name.slice(1);

/** The React component name of a definition id: `engine.empty-state` is `EmptyState`. */
export const componentName = (id: string) =>
  (id.split(".").pop() ?? "").split("-").map(pascal).join("");

const isNode = (value: unknown): value is SpecNode =>
  typeof value === "object" && value !== null && "component" in value;

const isIcon = (value: unknown): value is { type: "icon"; id: string } =>
  typeof value === "object" &&
  value !== null &&
  (value as { type?: unknown }).type === "icon" &&
  typeof (value as { id?: unknown }).id === "string";

/**
 * React for a spec, with per-icon imports, as a developer would write it. `importOf` names the
 * module of each component: `@uiuxengine/react`, or the file of an installed block. A spec's
 * state is an initial value, so it becomes `default<State>`.
 */
export function reactExample(spec: SpecNode, importOf: (component: string) => string): string {
  const imports = new Map<string, string>();
  const attribute = (key: string, value: unknown) =>
    typeof value === "string" ? `${key}="${value}"` : `${key}={${JSON.stringify(value)}}`;

  const jsx = (node: SpecNode, indent: string): string => {
    const name = componentName(node.component);
    imports.set(name, importOf(node.component));
    const attributes: string[] = [];
    for (const [key, value] of Object.entries(node.props ?? {})) {
      attributes.push(value === true ? key : attribute(key, value));
    }
    for (const [key, value] of Object.entries(node.state ?? {})) {
      attributes.push(attribute(`default${pascal(key)}`, value));
    }
    for (const [key, value] of Object.entries(node.slots ?? {})) {
      if (isIcon(value)) {
        const icon = `Icon${value.id.split("-").map(pascal).join("")}`;
        imports.set(icon, `@uiuxicons/react/icons/${value.id}`);
        attributes.push(`${key}={${icon}}`);
      } else if (isNode(value)) {
        attributes.push(`${key}={${jsx(value, `${indent}  `).trim()}}`);
      } else if (Array.isArray(value) && value.every(isNode)) {
        const items = value.map((item) => jsx(item, `${indent}      `));
        attributes.push(
          `${key}={\n${indent}    <>\n${items.join("\n")}\n${indent}    </>\n${indent}  }`,
        );
      }
    }
    const inline = `<${name}${attributes.map((text) => ` ${text}`).join("")} />`;
    if (!inline.includes("\n") && inline.length + indent.length <= 90) return `${indent}${inline}`;
    return `${indent}<${name}\n${attributes.map((text) => `${indent}  ${text}`).join("\n")}\n${indent}/>`;
  };

  const body = jsx(spec, "    ");
  const groups = [...imports]
    .sort(([, a], [, b]) => a.localeCompare(b))
    .reduce<Map<string, string[]>>((result, [name, from]) => {
      result.set(from, [...(result.get(from) ?? []), name]);
      return result;
    }, new Map());
  const header = [...groups].map(
    ([from, names]) => `import { ${names.sort().join(", ")} } from "${from}";`,
  );
  return `${header.join("\n")}\n\nexport function Example() {\n  return (\n${body}\n  );\n}`;
}
