import { components } from "@uiuxengine/components";
import { type PreviewCase, previewCases } from "@uiuxengine/core";
import { reactComponents } from "@uiuxengine/react";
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

/**
 * Every registered component in every axis combination and state, from the same matrix the
 * conformance tests and the Figma sync use. Pointer and focus states are forced with attributes.
 */
export function ComponentGallery() {
  return reactComponents.map(({ contract, component: Component }) => {
    const design = components.find((candidate) => candidate.contract.id === contract.id)?.design;
    if (!design) return null;
    const matrix = rows(previewCases(contract, design));
    const states = matrix[0]?.map((preview) => preview.state) ?? [];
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
                <span className="sr-only">{design.axes.join(" and ")}</span>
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
                  {row.map((preview) => (
                    <td key={preview.state}>
                      <Component {...preview.props} {...preview.forced} />
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </Section>
    );
  });
}
