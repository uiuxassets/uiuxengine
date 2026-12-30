import type { AgentDefinition, RegistryItem } from "@uiuxengine/cli";
import {
  type ComponentContract,
  componentClass,
  inSpecs,
  kebab,
  type PropDef,
  type SlotDef,
  toJSONSchema,
} from "@uiuxengine/core";
import { reactComponents } from "@uiuxengine/react";
import { Fragment } from "react";
import { PRO_REGISTRY_URL, REPOSITORY_URL } from "../config.ts";
import { designs, siteComponents } from "../definitions.ts";
import { Island } from "../island.tsx";
import { ProImages } from "../islands/pro-item.tsx";
import type { WorkbenchProps } from "../islands/workbench.tsx";
import { CodeBlock, Section } from "../parts.tsx";
import { href, type Page, type ProItem, type SiteData } from "../site.ts";
import { reactExample } from "../workbench/code.ts";
import { nodeSpec, type SpecNode, startNode } from "../workbench/node.ts";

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

const npmComponents = new Set(reactComponents.map(({ contract }) => contract.id));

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
): { id: string; example: SpecNode; title: string } | undefined {
  const contractOf = (id: string) =>
    siteComponents.find((entry) => entry.contract.id === id)?.contract;
  if (contractOf(definition.id)?.item === undefined) return undefined;
  for (const candidate of definitions) {
    const contract = contractOf(candidate.id);
    const accepts = Object.values(contract?.slots ?? {}).some(
      (slot) => slot.kind === "content" && slot.accepts.includes(definition.id),
    );
    if (contract && accepts) {
      return {
        id: candidate.id,
        example: candidate.example as SpecNode,
        title: words(contract.name),
      };
    }
  }
  return undefined;
}

/** The workbench's props: the examples it switches between, and where installed blocks live. */
function workbenchProps(
  definition: AgentDefinition,
  contract: ComponentContract,
  container: { id: string; example: SpecNode } | undefined,
  data: SiteData,
  path: string,
): WorkbenchProps {
  const examples: Record<string, SpecNode> = {};
  for (const slot of Object.values(contract.slots ?? {})) {
    if (slot.kind !== "content" || slot.multiple) continue;
    for (const accepted of slot.accepts) {
      const found = data.registry.agents.definitions.find(({ id }) => id === accepted);
      if (found) examples[accepted] = found.example as SpecNode;
    }
  }
  const blocks = Object.fromEntries(
    data.registry.items
      .filter(({ id }) => !npmComponents.has(id))
      .map(({ id, name }) => [id, name]),
  );
  return {
    id: definition.id,
    example: definition.example as SpecNode,
    ...(container ? { container: { id: container.id, example: container.example } } : {}),
    examples,
    blocks,
    root: href(path, "/"),
    tokensPage: href(path, "/tokens/"),
  };
}

function definitionPage(
  definition: AgentDefinition,
  item: RegistryItem | undefined,
  container: { id: string; example: SpecNode; title: string } | undefined,
  data: SiteData,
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
  const folder = item?.name ?? definition.alias ?? contract.name;
  const importOf = (id: string) =>
    npmComponents.has(id) ? "@uiuxengine/react" : `./blocks/${folder}/${folder}.tsx`;

  return {
    path,
    title,
    section: isBlock ? "blocks" : "components",
    inspector: true,
    workbench: true,
    description:
      contract.description ?? `${title}, a UI/UX Engine ${isBlock ? "block" : "component"}.`,
    body: (
      <>
        <header className="intro">
          <div className="page-bar">
            <div>
              <p className="eyebrow">
                <a href={href(path, isBlock ? "/blocks/" : "/components/")}>
                  {isBlock ? "Blocks" : "Components"}
                </a>{" "}
                · <code>{definition.id}</code> · version {definition.version}
              </p>
              <h1>{title}</h1>
            </div>
            <ul className="page-actions" aria-label={`${title} links`}>
              <li>
                <a
                  href={`${REPOSITORY_URL}/tree/main/${
                    isBlock ? `registry/blocks/${folder}` : `packages/components/src/${folder}`
                  }`}
                >
                  Source
                </a>
              </li>
              {isBlock && item ? (
                <li>
                  <a href={href(path, `/r/${item.name}.json`)}>Registry item</a>
                </li>
              ) : null}
            </ul>
          </div>
          <p className="lead">{contract.description}</p>
        </header>

        <Island
          name="workbench"
          className="workbench-island"
          props={workbenchProps(definition, contract, container, data, path)}
        />

        <div className="reference">
          <Section title="Every variant and state" id="preview">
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
                them in <code>uiuxengine.lock.json</code>. The files are yours to edit;{" "}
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
            <CodeBlock code={reactExample(example, importOf)} language="tsx" />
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
            {inSpecs(contract) ? (
              <>
                <p>
                  Agents describe interfaces as JSON specs. A spec renders only after it validates
                  against the installed contracts, the approved icons, and the host's actions and
                  destinations. Edit it to see.
                  {container
                    ? ` ${title}s render in a ${container.title}, so this spec has some in one.`
                    : null}
                </p>
                <Island
                  name="spec"
                  props={
                    container
                      ? {
                          spec: container.example,
                          label: `${title}s in a spec`,
                          root: href(path, "/"),
                        }
                      : { spec: example, label: `${title} spec`, root: href(path, "/") }
                  }
                />
              </>
            ) : (
              <p>
                Specs can't use {title}: its contract sets <code>specs: false</code>, so spec
                validation rejects it and the agent index leaves it out. Render it from React.
              </p>
            )}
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
                    <code>{item.engineRange}</code>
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
        </div>
      </>
    ),
  };
}

const proPath = (item: ProItem) => `/blocks/${item.name}/`;

/**
 * A Pro item's page: what the catalogue says of it, its live preview, which is another site in a
 * frame, and its code, which the browser asks the account service for (ADR 0059).
 */
function proItemPage(item: ProItem, data: SiteData): Page {
  const path = proPath(item);
  return {
    path,
    section: "blocks",
    title: item.title,
    description: item.description,
    body: (
      <>
        <header className="intro">
          <p className="eyebrow">
            <a href={href(path, "/blocks/")}>Blocks</a> · <span className="pro-badge">Pro</span>
          </p>
          <h1>{item.title}</h1>
          <p className="lead">{item.description}</p>
        </header>
        <Island
          name="proItem"
          className="pro-item"
          props={{
            name: item.name,
            title: item.title,
            images: {
              light: href(path, `/images/pro/${item.name}-light.png`),
              dark: href(path, `/images/pro/${item.name}-dark.png`),
              ...item.image,
            },
            preview: `${data.offer?.previews}/${item.name}/`,
            proPage: href(path, "/pro/"),
            accounts: data.accounts,
          }}
        />
        <div className="reference">
          <Section title="Install" id="install">
            <p>
              This block is part of <a href={href(path, "/pro/")}>Pro</a>, so installing it needs a
              membership. Sign in once on each computer, then add it.
            </p>
            <CodeBlock
              code={`npx @uiuxengine/cli login ${PRO_REGISTRY_URL}\nnpx @uiuxengine/cli add ${item.name} --registry ${PRO_REGISTRY_URL}`}
              language="bash"
            />
            <p>
              The CLI copies the block's files into <code>src/blocks/{item.name}/</code>, as it does
              for every block. They work without an account, and you can edit them, under the{" "}
              <a href={href(path, "/legal/pro-license/")}>Pro License Agreement</a>. See{" "}
              <a href={href(path, "/docs/blocks/")}>Blocks and the CLI</a>.
            </p>
          </Section>
          <Section title="Engine" id="engine">
            <p>
              Made and checked for UI/UX Engine <code>{item.engineRange}</code>.
            </p>
          </Section>
        </div>
      </>
    ),
  };
}

function indexPage(
  kind: "components" | "blocks",
  pages: readonly { page: Page; definition: AgentDefinition }[],
  pro: readonly ProItem[] = [],
): Page {
  const path = `/${kind}/`;
  const isBlocks = kind === "blocks";
  return {
    path,
    section: kind,
    sectionIndex: true,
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
              <p className="muted card-meta">
                <code>{definition.id}</code> · {definition.version}
              </p>
            </li>
          ))}
          {pro.map((item) => (
            <li key={item.name} className="card">
              <ProImages
                title={item.title}
                images={{
                  light: href(path, `/images/pro/${item.name}-light.png`),
                  dark: href(path, `/images/pro/${item.name}-dark.png`),
                  ...item.image,
                }}
              />
              <h2>
                <a href={href(path, proPath(item))}>{item.title}</a>
              </h2>
              <p>{item.description}</p>
              <p className="muted card-meta">
                <span className="pro-badge">Pro</span>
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

/**
 * The Engine's components that specs can't use, described as the agent index describes the others,
 * with an example from the design's placeholders. The site documents them all.
 */
function outsideSpecs(described: readonly AgentDefinition[]): AgentDefinition[] {
  const ids = new Set(described.map(({ id }) => id));
  const install = described.find(({ source }) => source === "npm")?.install;
  const contracts = new Map(siteComponents.map(({ contract }) => [contract.id, contract]));
  return reactComponents.flatMap(({ contract }) => {
    const design = designs.get(contract.id);
    if (ids.has(contract.id) || inSpecs(contract) || !design) return [];
    return [
      {
        id: contract.id,
        alias: kebab(contract.name),
        name: contract.name,
        version: contract.version,
        source: "npm" as const,
        description: contract.description ?? "",
        guidelines: [...(contract.guidelines ?? [])],
        className: componentClass(contract),
        schema: toJSONSchema(contract),
        // No spec has the component, so none can bind its events.
        events: [],
        example: nodeSpec(startNode(contract, design), contracts) as AgentDefinition["example"],
        ...(install ? { install } : {}),
      },
    ];
  });
}

export function definitionPages(data: SiteData): Page[] {
  const items = new Map(data.registry.items.map((item) => [item.id, item]));
  const definitions = [
    ...data.registry.agents.definitions,
    ...outsideSpecs(data.registry.agents.definitions),
  ];
  const built = definitions.map((definition) => ({
    definition,
    page: definitionPage(
      definition,
      items.get(definition.id),
      containerOf(definition, definitions),
      data,
    ),
  }));
  const components = built.filter(({ definition }) => definition.source === "npm");
  const blocks = built.filter(({ definition }) => definition.source === "registry");
  return [
    indexPage("components", components),
    ...components.map(({ page }) => page),
    indexPage("blocks", blocks, data.pro),
    ...blocks.map(({ page }) => page),
    ...data.pro.map((item) => proItemPage(item, data)),
  ];
}
