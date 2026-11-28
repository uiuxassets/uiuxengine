import { type PreviewCase, previewCases } from "@uiuxengine/core";
import { designs, siteComponents } from "../definitions.ts";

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
 * Figma sync use. Pointer and focus states are forced with attributes.
 */
export function Matrix({ id }: { id: string }) {
  const registered = siteComponents.find(({ contract }) => contract.id === id);
  const design = designs.get(id);
  if (!registered || !design) return null;
  const { contract, component: Component } = registered;
  const matrix = rows(previewCases(contract, design));
  const states = matrix[0]?.map((preview) => preview.state) ?? [];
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
                  <td key={preview.state} inert>
                    <Component {...preview.props} {...preview.forced} />
                  </td>
                ))}
              </tr>
            );
          })}
        </tbody>
      </table>
    </section>
  );
}
