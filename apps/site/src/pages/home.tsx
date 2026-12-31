import { buttonContract } from "@uiuxengine/components";
import { LinkButton, reactComponents } from "@uiuxengine/react";
import { Island } from "../island.tsx";
import { CodeBlock } from "../parts.tsx";
import { href, type Page, type SiteData } from "../site.ts";

const here = "/";
const link = (to: string) => href(here, to);

/** The Button contract as the data it is, trimmed to what fits on a slide. */
function contractExcerpt(): string {
  const { id, name, version, props, slots, events, semantics } = buttonContract;
  const pick = { variant: props.variant, size: props.size, label: props.label };
  return JSON.stringify({ id, name, version, props: pick, slots, events, semantics }, null, 2);
}

const emptyStateSpec = {
  component: "uiux.empty-state",
  props: { title: "No reports yet", description: "Reports you create appear here." },
  slots: {
    icon: { type: "icon", id: "inbox" },
    action: {
      component: "uiux.button",
      props: { variant: "primary", label: "Create report" },
      slots: { icon: { type: "icon", id: "plus" } },
      events: { press: { action: "reports.create" } },
    },
  },
};

export function homePage(data: SiteData): Page {
  return {
    path: here,
    title: "UI/UX Engine: the interface engine for humans and machines",
    description:
      "An interface engine that connects design, code and AI. One serializable definition per component drives React, native Figma components and the specs agents write. Its foundation is open source under the MIT license.",
    body: (
      <div className="home">
        <section className="hero" aria-labelledby="hero-title">
          <h1 id="hero-title">The interface engine for humans and machines</h1>
          <p className="lead">
            UI/UX Engine connects design, code and AI. Each component is described once, as data.
            That one definition renders in React, syncs to Figma as a native component, and checks
            the JSON specs that agents write. It isn't another React component library: it is what
            keeps the library, the design file and the agent in step.
          </p>
          <p className="actions">
            <LinkButton
              variant="primary"
              size="lg"
              href={link("/docs/installation/")}
              label="Get started"
            />
            <LinkButton
              variant="secondary"
              size="lg"
              href={link("/components/")}
              label="Browse components"
            />
          </p>
          <CodeBlock code="npm install @uiuxengine/react @uiuxicons/react" language="bash" />
        </section>

        <section className="section" aria-labelledby="one-definition">
          <h2 id="one-definition">One definition</h2>
          <p>
            The Button's contract is plain JSON: its props, slots, events and semantics. Its design,
            also data, says how each variant and state looks, in tokens. Nothing in either is React
            or Figma.
          </p>
          <div className="channels">
            <figure className="channel">
              <figcaption>The definition</figcaption>
              <CodeBlock code={contractExcerpt()} language="json" />
            </figure>
            <figure className="channel">
              <figcaption>In React</figcaption>
              <p className="muted">
                Live. The color mode and density switches at the top of the page change it, as they
                would in your app.
              </p>
              <Island name="showcase" props={{}} />
            </figure>
            <figure className="channel">
              <figcaption>In Figma</figcaption>
              <p className="muted">
                The same Button, synced by the plugin as a native component set with variables,
                variants and properties.
              </p>
              <img
                src={link("/images/figma-button.png")}
                alt="The Button component set in Figma: rows of primary, secondary, ghost and danger buttons in three sizes, in every pointer, focus, disabled and loading state."
                width="1600"
                height="880"
                loading="lazy"
              />
            </figure>
          </div>
        </section>

        <section className="section" aria-labelledby="specs">
          <h2 id="specs">Rendered from a spec</h2>
          <p>
            An agent describes an interface as JSON. The renderer validates it against the installed
            contracts, the approved icons and the actions the host allows, and renders it with the
            production components, or renders nothing. Edit the spec.
          </p>
          <Island name="spec" props={{ spec: emptyStateSpec, label: "Empty State spec" }} />
        </section>

        <div className="features">
          <section className="feature" aria-labelledby="modes">
            <h2 id="modes">Color mode and density</h2>
            <p>
              Light and dark colors and three densities are tokens, set with an attribute on any
              element. Size stays local to a component; density comes from where it sits.
            </p>
            <LinkButton
              className="feature-link"
              href={link("/docs/theming/")}
              label="Theming and density"
            />
          </section>
          <section className="feature" aria-labelledby="own">
            <h2 id="own">Your own components</h2>
            <p>
              Define components in your own namespace with the same contracts and designs. The CLI
              generates their CSS and manifest, and the plugin syncs them to Figma.
            </p>
            <LinkButton
              className="feature-link"
              href={link("/docs/own-components/")}
              label="Your own components"
            />
          </section>
          <section className="feature" aria-labelledby="blocks">
            <h2 id="blocks">Blocks you own</h2>
            <p>
              Compositions such as the Empty State come as source. The CLI copies them into your
              project and upgrades them without overwriting your edits.
            </p>
            <LinkButton className="feature-link" href={link("/blocks/")} label="Blocks" />
          </section>
          <section className="feature" aria-labelledby="agents">
            <h2 id="agents">Agent access</h2>
            <p>
              Coding agents read every definition's schema and example from <code>llms.txt</code>{" "}
              and a read-only MCP server, and validate specs before they render.
            </p>
            <LinkButton
              className="feature-link"
              href={link("/docs/agents/")}
              label="Agents and MCP"
            />
          </section>
        </div>

        <section className="section status" aria-labelledby="status">
          <h2 id="status">Status</h2>
          <p>
            Version {data.version} is an early preview, with {reactComponents.length}{" "}
            <a href={link("/components/")}>components</a> and{" "}
            {data.registry.items.length + data.pro.length} <a href={link("/blocks/")}>blocks</a>.
            One definition of each drives React, Figma and, for all but Tabs and Splitter, specs.
            More follow in each release; the <a href={link("/changelog/")}>changelog</a> lists what
            changed.
          </p>
        </section>
      </div>
    ),
  };
}
