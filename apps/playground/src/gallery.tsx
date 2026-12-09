import { components } from "@uiuxengine/components";
import {
  type ComponentContract,
  isContentItem,
  type PreviewCase,
  previewCases,
  slotItems,
} from "@uiuxengine/core";
import { reactComponents, Tabs } from "@uiuxengine/react";
import type { ReactNode } from "react";
import { Section } from "./section.tsx";

function title(name: string): string {
  return name.charAt(0).toUpperCase() + name.slice(1);
}

/** Groups preview cases into rows of one axis combination each, with a cell per state. */
function rows(cases: readonly PreviewCase[]): PreviewCase[][] {
  const byAxes = new Map<string, PreviewCase[]>();
  for (const preview of cases) {
    const key = JSON.stringify(preview.axes);
    byAxes.set(key, [...(byAxes.get(key) ?? []), preview]);
  }
  return [...byAxes.values()];
}

const byId = new Map(reactComponents.map((entry) => [entry.contract.id, entry]));

/** Preview props with content slot items rendered as components, as a spec renders them. */
function withElements(
  contract: ComponentContract,
  props: Record<string, unknown>,
): Record<string, unknown> {
  const result = { ...props };
  for (const [name, slot] of Object.entries(contract.slots ?? {})) {
    if (slot.kind !== "content" || props[name] === undefined) continue;
    const elements = slotItems(props[name]).map((item, index) => {
      if (!isContentItem(item)) return item as ReactNode;
      const child = byId.get(item.component);
      if (!child) return null;
      const Child = child.component;
      // biome-ignore lint/suspicious/noArrayIndexKey: placeholder items are static
      return <Child key={index} {...withElements(child.contract, item.props ?? {})} />;
    });
    result[name] = slot.multiple ? elements : elements[0];
  }
  return result;
}

/**
 * Every registered component in every axis combination and state, from the same matrix the
 * conformance tests and the Figma sync use. Pointer and focus states are forced with attributes.
 * An option, a menu item or a tab is shown inside the listbox, menu or tab list its role needs, and
 * a tab panel inside a Tabs root.
 */
export function ComponentGallery() {
  return reactComponents.map(({ contract, component: Component }) => {
    const design = components.find((candidate) => candidate.contract.id === contract.id)?.design;
    if (!design) return null;
    const matrix = rows(previewCases(contract, design));
    const states = matrix[0]?.map((preview) => preview.state) ?? [];
    const { role } = contract.semantics;
    return (
      <Section
        key={contract.id}
        title={title(contract.name)}
        {...(contract.description ? { description: contract.description } : {})}
      >
        <table className="matrix">
          <thead>
            <tr>
              <th scope="col">
                <span className="sr-only">{design.axes.join(" and ") || "Component"}</span>
              </th>
              {states.map((state) => (
                <th key={state} scope="col">
                  {state}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {matrix.map((row) => {
              const axes = Object.values(row[0]?.axes ?? {}).join(" · ") || contract.name;
              return (
                <tr key={axes}>
                  <th scope="row">{axes}</th>
                  {row.map((preview) => {
                    const rendered = (
                      <Component {...withElements(contract, preview.props)} {...preview.forced} />
                    );
                    return (
                      <td key={preview.state}>
                        {role === "option" ? (
                          <div role="listbox" aria-label={`${axes}, ${preview.state}`}>
                            {rendered}
                          </div>
                        ) : role === "menuitem" ? (
                          <div role="menu" aria-label={`${axes}, ${preview.state}`}>
                            {rendered}
                          </div>
                        ) : role === "tab" ? (
                          <div role="tablist" aria-label={`${axes}, ${preview.state}`}>
                            {rendered}
                          </div>
                        ) : role === "tabpanel" ? (
                          <Tabs value={String(preview.props.value ?? "")}>{rendered}</Tabs>
                        ) : (
                          rendered
                        )}
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </Section>
    );
  });
}
