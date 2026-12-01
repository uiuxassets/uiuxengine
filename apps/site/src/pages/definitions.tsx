import type { AgentDefinition, RegistryItem } from "@uiuxengine/cli";
import type { ComponentContract, PropDef, SlotDef } from "@uiuxengine/core";
import { reactComponents } from "@uiuxengine/react";
import { Fragment } from "react";
import { siteComponents } from "../definitions.ts";
import { Island } from "../island.tsx";
import { CodeBlock, Section } from "../parts.tsx";
import { href, type Page, type SiteData } from "../site.ts";

const pascal = (name: string) => name.charAt(0).toUpperCase() + name.slice(1);
const words = (name: string) =>
  pascal(name)
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/-(\w)/g, (_, letter: string) => ` ${letter.toUpperCase()}`);

function typeOf(prop: PropDef): string {
  switch (prop.kind) {
    case "enum":
      return prop.values.map((value) => `"${value}"`).join(" | ");
    case "text":
      return prop.maxLength ? `text, up to ${prop.maxLength}` : "text";
    case "number":
      return prop.integer ? "integer" : "number";
    default:
      return prop.kind;
  }
}

function slotType(slot: SlotDef): string {
  if (slot.kind === "icon") return "icon";
  return `${slot.multiple ? "list of " : ""}${slot.accepts.join(", ")}`;
}

interface SpecNode {
  component: string;
  props?: Record<string, unknown>;
  slots?: Record<string, unknown>;
}

/** The React component name of a definition id: `engine.empty-state` is `EmptyState`. */
const componentName = (id: string) => (id.split(".").pop() ?? "").split("-").map(pascal).join("");

const npmComponents = new Set(reactComponents.map(({ contract }) => contract.id));

/** React for an example spec, with per-icon imports, as a developer would write it. */
function reactExample(example: SpecNode, folder: string) {
  const imports = new Map<string, string>();
  const jsx = (node: SpecNode, indent: string): string => {
    const name = componentName(node.component);
    imports.set(
      name,
      npmComponents.has(node.component) ? "@uiuxengine/react" : `./blocks/${folder}/${folder}.tsx`,
    );
    const attributes: string[] = [];
    for (const [key, value] of Object.entries(node.props ?? {})) {
      attributes.push(
        typeof value === "string" ? `${key}="${value}"` : `${key}={${JSON.stringify(value)}}`,
      );
    }
    for (const [key, value] of Object.entries(node.slots ?? {})) {
      const icon = value as { type?: string; id?: string };
      if (icon.type === "icon" && icon.id) {
        const component = `Icon${icon.id.split("-").map(pascal).join("")}`;
        imports.set(component, `@uiuxicons/react/icons/${icon.id}`);
        attributes.push(`${key}={${component}}`);
      } else if (value && typeof value === "object" && "component" in value) {
        attributes.push(`${key}={${jsx(value as SpecNode, `${indent}  `).trim()}}`);
      }
    }
    const inline = `<${name} ${attributes.join(" ")} />`;
    if (inline.length + indent.length <= 90) return `${indent}${inline}`;
    return `${indent}<${name}\n${attributes.map((attribute) => `${indent}  ${attribute}`).join("\n")}\n${indent}/>`;
  };
  const body = jsx(example, "    ");
  const lines = [...imports]
    .sort(([, a], [, b]) => a.localeCompare(b))
    .reduce<Map<string, string[]>>((groups, [name, from]) => {
      groups.set(from, [...(groups.get(from) ?? []), name]);
      return groups;
    }, new Map());
  const header = [...lines].map(
    ([from, names]) => `import { ${names.join(", ")} } from "${from}";`,
  );
  return `${header.join("\n")}\n\nexport function Example() {\n  return (\n${body}\n  );\n}`;
}

function Reference({ contract }: { contract: ComponentContract }) {
  const props = Object.entries(contract.props);
  const slots = Object.entries(contract.slots ?? {});
  const events = Object.entries(contract.events ?? {});
  const states = Object.entries(contract.semantics.states ?? {});
  return (
    <>
      <Section title="Props" id="props">
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th scope="col">Prop</th>
                <th scope="col">Type</th>
                <th scope="col">Default</th>
                <th scope="col">Description</th>
              </tr>
            </thead>
            <tbody>
              {props.map(([name, prop]) => (
                <tr key={name}>
                  <th scope="row">
                    <code>{name}</code>
                    {prop.required ? <span className="required"> required</span> : null}
                  </th>
                  <td>
                    <code>{typeOf(prop)}</code>
                  </td>
                  <td>{prop.default === undefined ? "—" : <code>{String(prop.default)}</code>}</td>
                  <td>{prop.description}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>
      {slots.length > 0 ? (
        <Section title="Slots" id="slots">
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th scope="col">Slot</th>
                  <th scope="col">Takes</th>
                  <th scope="col">Description</th>
                </tr>
              </thead>
              <tbody>
                {slots.map(([name, slot]) => (
                  <tr key={name}>
                    <th scope="row">
                      <code>{name}</code>
                    </th>
                    <td>
                      <code>{slotType(slot)}</code>
                    </td>
                    <td>{slot.description}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Section>
      ) : null}
      {events.length > 0 ? (
        <Section title="Events" id="events">
          <dl className="terms">
            {events.map(([name, event]) => (
              <div key={name}>
                <dt>
                  <code>{name}</code>
                </dt>
                <dd>{event.description}</dd>
              </div>
            ))}
          </dl>
        </Section>
      ) : null}
      <Section title="Accessibility" id="accessibility">
        <ul>
          <li>
            Renders{" "}
            {contract.semantics.nativeElement
              ? `a native <${contract.semantics.nativeElement}>`
              : "an element"}{" "}
            with the role <code>{contract.semantics.role}</code>.
          </li>
          {states.map(([prop, attribute]) => (
            <li key={prop}>
              <code>{prop}</code> is announced as <code>{attribute}</code>.
            </li>
          ))}
          {Object.entries(contract.semantics.slots ?? {}).flatMap(([slot, related]) => [
            related.labelledBy ? (
              <li key={`${slot}-label`}>
                Its <code>{related.labelledBy}</code> part names the control in <code>{slot}</code>.
              </li>
            ) : null,
            related.describedBy?.length ? (
              <li key={`${slot}-description`}>
                {related.describedBy.map((part, index) => (
                  <Fragment key={part}>
                    {index > 0 ? " and " : "Its "}
                    <code>{part}</code>
                  </Fragment>
                ))}
                , when shown, {related.describedBy.length > 1 ? "describe" : "describes"} it.
              </li>
            ) : null,
            ...Object.entries(related.states ?? {}).map(([prop, attribute]) => (
              <li key={`${slot}-${prop}`}>
                <code>{prop}</code> is announced on it as <code>{attribute}</code>.
              </li>
            )),
          ])}
          {(contract.constraints ?? []).map((constraint, index) =>
            constraint.message ? (
              // biome-ignore lint/suspicious/noArrayIndexKey: constraints are a fixed list
              <li key={index}>{constraint.message}</li>
            ) : null,
          )}
        </ul>
      </Section>
    </>
  );
}

/**
 * The definition a collection item renders in, such as the Select an Option belongs to, because
 * the item's role needs that container around it.
 */
function containerOf(
  definition: AgentDefinition,
  definitions: readonly AgentDefinition[],
): { example: unknown; title: string } | undefined {
  const contractOf = (id: string) =>
    siteComponents.find((entry) => entry.contract.id === id)?.contract;
  if (contractOf(definition.id)?.item === undefined) return undefined;
  for (const candidate of definitions) {
    const contract = contractOf(candidate.id);
    const accepts = Object.values(contract?.slots ?? {}).some(
      (slot) => slot.kind === "content" && slot.accepts.includes(definition.id),
    );
    if (contract && accepts) return { example: candidate.example, title: words(contract.name) };
  }
  return undefined;
}

function definitionPage(
  definition: AgentDefinition,
  item: RegistryItem | undefined,
  container: { example: unknown; title: string } | undefined,
): Page {
  const registered = siteComponents.find(({ contract }) => contract.id === definition.id);
  if (!registered) throw new Error(`The site doesn't render ${definition.id}.`);
  const { contract } = registered;
  const isBlock = definition.source === "registry";
  const path = isBlock
    ? `/blocks/${item?.name}/`
    : `/components/${definition.alias ?? contract.name}/`;
  const title = item?.title ?? words(contract.name);
  const example = definition.example as SpecNode;
  const folder = item?.name ?? contract.name;

  return {
    path,
    title,
    description:
      contract.description ?? `${title}, a UI/UX Engine ${isBlock ? "block" : "component"}.`,
    body: (
      <article className="definition">
        <p className="eyebrow">
          <a href={href(path, isBlock ? "/blocks/" : "/components/")}>
            {isBlock ? "Blocks" : "Components"}
          </a>{" "}
          · <code>{definition.id}</code> · version {definition.version}
        </p>
        <h1>{title}</h1>
        <p className="lead">{contract.description}</p>

        <Section title="Preview" id="preview">
          <p>
            Every variant in every state, drawn by the same definition that the Figma sync and the
            tests use.
          </p>
          <Island name="matrix" props={{ id: definition.id }} />
        </Section>

        <Section title="Install" id="install">
          {definition.install ? <CodeBlock code={definition.install} language="bash" /> : null}
          {isBlock ? (
            <p>
              The CLI copies the block's files into <code>src/blocks/{folder}/</code> and records
              them in <code>engine.lock.json</code>. The files are yours to edit;{" "}
              <code>upgrade</code> keeps your edits. See{" "}
              <a href={href(path, "/docs/blocks/")}>Blocks and the CLI</a>.
            </p>
          ) : (
            <p>
              Components come from npm and stay identical to their definition and their Figma
              component. See <a href={href(path, "/docs/installation/")}>Installation</a>.
            </p>
          )}
        </Section>

        <Section title="Usage" id="usage">
          <CodeBlock code={reactExample(example, folder)} language="tsx" />
        </Section>

        {contract.guidelines?.length ? (
          <Section title="Guidelines" id="guidelines">
            <ul>
              {contract.guidelines.map((guideline) => (
                <li key={guideline}>{guideline}</li>
              ))}
            </ul>
          </Section>
        ) : null}

        <Reference contract={contract} />

        <Section title="As a spec" id="spec">
          <p>
            Agents describe interfaces as JSON specs. A spec renders only after it validates against
            the installed contracts, the approved icons and the host's actions. Edit it to see.
            {container
              ? ` ${title}s render in a ${container.title}, so this spec has some in one.`
              : null}
          </p>
          <Island
            name="spec"
            props={
              container
                ? { spec: container.example, label: `${title}s in a spec` }
                : { spec: example, label: `${title} spec` }
            }
          />
          <details>
            <summary>JSON Schema of the props</summary>
            <CodeBlock code={JSON.stringify(definition.schema, null, 2)} language="json" />
          </details>
        </Section>

        {item ? (
          <Section title="Registry item" id="item">
            <dl className="terms">
              <div>
                <dt>Files</dt>
                <dd>
                  {item.files.map((file) => (
                    <code key={file.path} className="block">
                      {`src/blocks/${item.name}/${file.path}`}
                    </code>
                  ))}
                </dd>
              </div>
              <div>
                <dt>Packages it imports</dt>
                <dd>
                  {item.dependencies.map((dependency) => (
                    <code key={dependency}>{dependency} </code>
                  ))}
                </dd>
              </div>
              <div>
                <dt>Engine</dt>
                <dd>
                  <code>{item.engine}</code>
                </dd>
              </div>
              <div>
                <dt>License</dt>
                <dd>{item.license}, free</dd>
              </div>
              <div>
                <dt>Item</dt>
                <dd>
                  <a href={href(path, `/r/${item.name}.json`)}>{`/r/${item.name}.json`}</a>, in{" "}
                  <a href={href(path, "/docs/registry/")}>item format {item.itemFormat}</a>
                </dd>
              </div>
            </dl>
          </Section>
        ) : null}
      </article>
    ),
  };
}

function indexPage(
  kind: "components" | "blocks",
  pages: readonly { page: Page; definition: AgentDefinition }[],
): Page {
  const path = `/${kind}/`;
  const isBlocks = kind === "blocks";
  return {
    path,
    title: isBlocks ? "Blocks" : "Components",
    description: isBlocks
      ? "Blocks are compositions you own: a definition plus React source, installed and upgraded with the Engine CLI."
      : "Components installed from npm, each described once as data and rendered in React, Figma and specs.",
    body: (
      <article className="index">
        <h1>{isBlocks ? "Blocks" : "Components"}</h1>
        <p className="lead">
          {isBlocks
            ? "A block is a composition you own: a definition plus React source that the CLI copies into your project and upgrades without overwriting your edits."
            : "Components come from npm. Each is described once, as data, and that description drives React, Figma and agent specs."}
        </p>
        <ul className="cards">
          {pages.map(({ page, definition }) => (
            <li key={page.path} className="card">
              <h2>
                <a href={href(path, page.path)}>{page.title}</a>
              </h2>
              <p>{page.description}</p>
              <p className="muted">
                <code>{definition.id}</code> · {definition.version}
              </p>
            </li>
          ))}
        </ul>
        <p className="muted">
          {isBlocks
            ? `The registry has ${pages.length} ${pages.length === 1 ? "block" : "blocks"} in this preview. More come with each release.`
            : `The Engine has ${pages.length} ${pages.length === 1 ? "component" : "components"} in this preview. More come with each release.`}{" "}
          See the <a href={href(path, "/changelog/")}>changelog</a>.
        </p>
      </article>
    ),
  };
}

export function definitionPages(data: SiteData): Page[] {
  const items = new Map(data.registry.items.map((item) => [item.id, item]));
  const { definitions } = data.registry.agents;
  const built = definitions.map((definition) => ({
    definition,
    page: definitionPage(
      definition,
      items.get(definition.id),
      containerOf(definition, definitions),
    ),
  }));
  const components = built.filter(({ definition }) => definition.source === "npm");
  const blocks = built.filter(({ definition }) => definition.source === "registry");
  return [
    indexPage("components", components),
    ...components.map(({ page }) => page),
    indexPage("blocks", blocks),
    ...blocks.map(({ page }) => page),
  ];
}
