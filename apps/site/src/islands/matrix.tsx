import {
  type ComponentContract,
  isContentItem,
  type PreviewCase,
  previewCases,
  slotItems,
} from "@uiuxengine/core";
import { Tabs } from "@uiuxengine/react";
import type { ReactNode } from "react";
import { designs, siteComponents } from "../definitions.ts";

const byId = new Map(siteComponents.map((entry) => [entry.contract.id, entry]));

/** Preview props with content slot items rendered as components, items within items included. */
function withElements(
  contract: ComponentContract,
  props: Record<string, unknown>,
): Record<string, unknown> {
  const result = { ...props };
  for (const [name, slot] of Object.entries(contract.slots ?? {})) {
    if (slot.kind !== "content" || props[name] === undefined) continue;
    const items = slotItems(props[name]).map((item, index) => {
      if (!isContentItem(item)) return item as ReactNode;
      const child = byId.get(item.component);
      if (!child) return null;
      const Child = child.component;
      // biome-ignore lint/suspicious/noArrayIndexKey: placeholder items are static
      return <Child key={index} {...withElements(child.contract, item.props ?? {})} />;
    });
    result[name] = slot.multiple ? items : items[0];
  }
  return result;
}

/** Preview cases in rows of one axis combination each, with a cell per state. */
function rows(cases: readonly PreviewCase[]): PreviewCase[][] {
  const byAxes = new Map<string, PreviewCase[]>();
  for (const preview of cases) {
    const key = JSON.stringify(preview.axes);
    byAxes.set(key, [...(byAxes.get(key) ?? []), preview]);
  }
  return [...byAxes.values()];
}

/**
 * A component in every axis combination and state, from the matrix the conformance tests and the
 * Figma sync use. Pointer and focus states are forced with attributes. An option is shown inside
 * the listbox its role needs, and a tab panel inside the Tabs root it needs.
 */
export function Matrix({ id }: { id: string }) {
  const registered = siteComponents.find(({ contract }) => contract.id === id);
  const design = designs.get(id);
  if (!registered || !design) return null;
  const { contract, component: Component } = registered;
  const matrix = rows(previewCases(contract, design));
  const states = matrix[0]?.map((preview) => preview.state) ?? [];
  const isItem = contract.semantics.role === "option";
  const isPanel = contract.semantics.role === "tabpanel";
  return (
    <section
      className="matrix-scroll"
      aria-label={`${contract.name} preview`}
      // biome-ignore lint/a11y/noNoninteractiveTabindex: keyboard users scroll the matrix sideways, and its buttons are inert
      tabIndex={0}
    >
      <table className="matrix">
        <caption className="sr-only">
          {contract.name} in every {design.axes.join(" and ") || "variant"} and state
        </caption>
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
                    <td key={preview.state} inert>
                      {isItem ? (
                        <div role="listbox" aria-label={`${axes}, ${preview.state}`}>
                          {rendered}
                        </div>
                      ) : isPanel ? (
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
    </section>
  );
}
