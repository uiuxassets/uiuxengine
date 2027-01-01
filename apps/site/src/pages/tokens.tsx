import { collections } from "@uiuxengine/tokens";
import { designs, siteComponents } from "../definitions.ts";
import { Island } from "../island.tsx";
import { Section } from "../parts.tsx";
import { href, type Page } from "../site.ts";
import { dependentsOf, displayName, type TokenEntry, tokenIndex } from "../workbench/tokens.ts";

const names = new Map(
  siteComponents.map(({ contract }) => [contract.id, displayName(contract.name)]),
);

const INTROS: Readonly<Record<string, React.ReactNode>> = {
  "color-mode": (
    <>
      Colors, by meaning. Each aliases a palette primitive, and <code>data-uiux-color-mode</code>{" "}
      picks light or dark.
    </>
  ),
  theme:
    "The rest of the look, the same in light and dark: corners, strokes, fonts, icon style and motion.",
  density: (
    <>
      Sizes and spacing of controls and layout. Each aliases a size primitive, and{" "}
      <code>data-uiux-density</code> picks the mode.
    </>
  ),
  styles: "Typography and shadows, made of other tokens. They become Figma text and effect styles.",
  primitives:
    "The palette and the scales the semantic tokens point at. Components never bind to them directly.",
};

const ORDER = ["color-mode", "theme", "density", "styles", "primitives"];

function Value({ entry, mode }: { entry: TokenEntry; mode: string }) {
  const value = entry.modes.find((candidate) => candidate.mode === mode);
  if (!value) return null;
  return (
    <>
      {value.color ? (
        <span className="swatch" style={{ background: value.color }} aria-hidden="true" />
      ) : null}
      <code>{value.value}</code>
      {value.chain[1] ? <span className="muted token-chain"> {value.chain[1]}</span> : null}
    </>
  );
}

/** The token reference: every token in every mode, what it refers to and what reaches it. */
export function tokensPage(): Page {
  const path = "/tokens/";
  const index = tokenIndex(collections, designs.values());
  const sorted = [...collections].sort((a, b) => ORDER.indexOf(a.id) - ORDER.indexOf(b.id));
  return {
    path,
    title: "Tokens",
    section: "tokens",
    sectionIndex: true,
    panels: ["inspector"],
    anchors: sorted.map((collection) => ({
      id: `collection-${collection.id}`,
      title: collection.name,
    })),
    description:
      "Every UI/UX Engine design token in every color mode and density, with the primitive it refers to and the components it reaches. Point them at your own primitives and export the override file.",
    body: (
      <Island
        name="tokenEditor"
        className="contents"
        props={{ guide: href(path, "/docs/theming/") }}
        content={{
          intro: (
            <>
              <h1>Tokens</h1>
              <p className="lead">
                Components bind to semantic tokens, and semantic tokens point at primitives. Each
                row shows a token's value in every mode, the token it refers to, and what it
                reaches.
              </p>
              <p>
                The editor points color, theme and density tokens at other primitives, or at your
                own, and exports the file <code>generate</code> reads. Read{" "}
                <a href={href(path, "/docs/theming/")}>Theming and density</a> for how modes are
                chosen. A component's own page shows which tokens each of its parts uses.
              </p>
            </>
          ),
          reference: sorted.map((collection) => {
            const entries = [...index.values()].filter(
              (entry) => entry.collection === collection.id,
            );
            return (
              <Section
                key={collection.id}
                title={collection.name}
                id={`collection-${collection.id}`}
              >
                <p>
                  {INTROS[collection.id]} {entries.length} tokens.
                </p>
                <section
                  className="table-scroll"
                  aria-label={`${collection.name} tokens`}
                  // biome-ignore lint/a11y/noNoninteractiveTabindex: keyboard users scroll a wide table sideways
                  tabIndex={0}
                >
                  <table className="token-table">
                    <thead>
                      <tr>
                        <th scope="col">Token</th>
                        {collection.modes.map((mode) => (
                          <th key={mode} scope="col">
                            {collection.modes.length > 1 ? mode : "Value"}
                          </th>
                        ))}
                        <th scope="col">Reaches</th>
                      </tr>
                    </thead>
                    <tbody>
                      {entries.map((entry) => {
                        const reached = dependentsOf(index, entry.path);
                        return (
                          <tr key={entry.path} id={entry.path}>
                            <th scope="row">
                              <code>{entry.path}</code>
                              <span className="muted token-var">{entry.cssVar}</span>
                            </th>
                            {collection.modes.map((mode) => (
                              <td key={mode}>
                                <Value entry={entry} mode={mode} />
                              </td>
                            ))}
                            <td>
                              {reached.components.length > 0
                                ? reached.components.map((id) => names.get(id) ?? id).join(", ")
                                : null}
                              {reached.tokens.length > 0 ? (
                                <span className="muted">
                                  {reached.components.length > 0 ? "; " : ""}
                                  {reached.tokens.length}{" "}
                                  {reached.tokens.length === 1 ? "token" : "tokens"}
                                </span>
                              ) : null}
                              {reached.components.length + reached.tokens.length === 0 ? (
                                <span className="muted">Nothing yet</span>
                              ) : null}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </section>
              </Section>
            );
          }),
        }}
      />
    ),
  };
}
