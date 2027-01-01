import { type PreviewCase, previewCases } from "@uiuxengine/core";
import { IconCatalogProvider, Tabs } from "@uiuxengine/react";
import { designs, siteComponents } from "../definitions.ts";
import { icons } from "../icons.ts";
import { withElements } from "./elements.tsx";

const byId = new Map(siteComponents.map((entry) => [entry.contract.id, entry]));

/** Links in a preview go nowhere, as the preview's own `href` does. */
const nowhere = () => "#";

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
 * A component in one preview case. An option is shown inside the listbox its role needs, and a tab
 * panel inside the Tabs root it needs.
 */
function Case({ id, preview, label }: { id: string; preview: PreviewCase; label: string }) {
  const entry = byId.get(id);
  if (!entry) return null;
  const { contract, component: Component } = entry;
  const rendered = (
    <Component {...withElements(contract, preview.props, nowhere)} {...preview.forced} />
  );
  switch (contract.semantics.role) {
    case "option":
      return (
        <div role="listbox" aria-label={label}>
          {rendered}
        </div>
      );
    case "tabpanel":
      return <Tabs value={String(preview.props.value ?? "")}>{rendered}</Tabs>;
    default:
      return rendered;
  }
}

/** A component as its design first previews it, for a card. Inert, and rendered by the build alone. */
export function StaticPreview({ id }: { id: string }) {
  const contract = byId.get(id)?.contract;
  const design = designs.get(id);
  const [first] = contract && design ? previewCases(contract, design) : [];
  if (!first) return null;
  return (
    <IconCatalogProvider icons={icons}>
      <div inert>
        <Case id={id} preview={first} label={id} />
      </div>
    </IconCatalogProvider>
  );
}

/**
 * A component in every axis combination and state, from the matrix the conformance tests and the
 * Figma sync use. Pointer and focus states are forced with attributes.
 */
export function Matrix({ id }: { id: string }) {
  const registered = siteComponents.find(({ contract }) => contract.id === id);
  const design = designs.get(id);
  if (!registered || !design) return null;
  const { contract } = registered;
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
                {row.map((preview) => (
                  <td key={preview.state} inert>
                    <Case id={id} preview={preview} label={`${axes}, ${preview.state}`} />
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
