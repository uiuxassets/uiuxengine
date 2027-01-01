import type { AgentDefinition, RegistryItem } from "@uiuxengine/cli";
import {
  acceptedIds,
  type ComponentContract,
  componentClass,
  inSpecs,
  kebab,
  type PropDef,
  payloadSchema,
  type SlotDef,
  toJSONSchema,
} from "@uiuxengine/core";
import { Badge, Disclosure, reactComponents } from "@uiuxengine/react";
import { Fragment } from "react";
import { PRO_REGISTRY_URL, REPOSITORY_URL } from "../config.ts";
import { designs, siteComponents, words } from "../definitions.ts";
import { Island } from "../island.tsx";
import { StaticPreview } from "../islands/matrix.tsx";
import { type ItemImages, ProImages } from "../islands/stage.tsx";
import type { WorkbenchProps } from "../islands/workbench.tsx";
import { CodeBlock, Section } from "../parts.tsx";
import { href, type Page, type ProItem, type SiteData } from "../site.ts";
import { reactExample } from "../workbench/code.ts";
import { nodeSpec, type SpecNode, startNode } from "../workbench/node.ts";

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
  return `${slot.multiple ? "list of " : ""}${slot.accepts === "any" ? "any component" : slot.accepts.join(", ")}`;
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
      (slot) => slot.kind === "content" && acceptedIds(slot).includes(definition.id),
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

/** A Pro item's images, as addresses from a page. */
const proImages = (path: string, item: ProItem): ItemImages => ({
  light: href(path, `/images/pro/${item.name}-light.png`),
  dark: href(path, `/images/pro/${item.name}-dark.png`),
  ...item.image,
});

/** Where a definition comes from besides the Engine: a free block's item, or a Pro block's. */
interface Origin {
  item?: RegistryItem | undefined;
  pro?: ProItem | undefined;
  /** For an item of a collection, the definition it renders in. */
  container?: { id: string; example: SpecNode; title: string } | undefined;
}

/** The workbench's props: the examples it switches between, and where installed blocks live. */
function workbenchProps(
  definition: AgentDefinition,
  contract: ComponentContract,
  { container, item, pro }: Origin,
  data: SiteData,
  path: string,
): Omit<WorkbenchProps, "content"> {
  const examples: Record<string, SpecNode> = {};
  for (const slot of Object.values(contract.slots ?? {})) {
    if (slot.kind !== "content" || slot.multiple) continue;
    for (const accepted of acceptedIds(slot)) {
      const found = data.registry.agents.definitions.find(({ id }) => id === accepted);
      if (found) examples[accepted] = found.example as SpecNode;
    }
  }
  const blocks = Object.fromEntries(
    data.registry.items
      .filter(({ id }) => !npmComponents.has(id))
      .map(({ id, name }) => [id, name]),
  );
  if (pro) blocks[definition.id] = pro.name;
  return {
    id: definition.id,
    example: definition.example as SpecNode,
    ...(container ? { container: { id: container.id, example: container.example } } : {}),
    examples,
    blocks,
    root: href(path, "/"),
    tokensPage: href(path, "/tokens/"),
    ...(item ? { source: { from: "registry", item: href(path, `/r/${item.name}.json`) } } : {}),
    ...(pro
      ? {
          framed: {
            title: pro.title,
            contract,
            images: proImages(path, pro),
            preview: `${data.offer?.previews}/${pro.name}/`,
          },
          source: {
            from: "members",
            name: pro.name,
            proPage: href(path, "/pro/"),
            accounts: data.accounts,
          },
        }
      : {}),
  };
}

/** A definition's id and version, and whether it is free: the same line on every page and card. */
function Identity({ definition }: { definition: AgentDefinition }) {
  return (
    <>
      <code>{definition.id}</code> · version {definition.version} ·{" "}
      {definition.access === "pro" ? <Badge label="Pro" /> : "Free"}
    </>
  );
}

/**
 * The page of a component or a block, free or Pro. A Pro block's contract is public, so its page has
 * the same parts, except what needs the design or the component: the state matrix, and its
 * own spec among the screens of the Agent tab (ADR 0059).
 */
function definitionPage(definition: AgentDefinition, origin: Origin, data: SiteData): Page {
  const { item, pro, container } = origin;
  const contract =
    pro?.contract ?? siteComponents.find((entry) => entry.contract.id === definition.id)?.contract;
  if (!contract) throw new Error(`The site doesn't render ${definition.id}.`);
  const isBlock = definition.source === "registry";
  const folder = (item ?? pro)?.name ?? definition.alias ?? contract.name;
  const path = isBlock ? `/blocks/${folder}/` : `/components/${folder}/`;
  const title = (item ?? pro)?.title ?? words(contract.name);
  const example = definition.example as SpecNode;
  const importOf = (id: string) =>
    npmComponents.has(id) ? "@uiuxengine/react" : `./blocks/${folder}/${folder}.tsx`;

  return {
    path,
    title,
    section: isBlock ? "blocks" : "components",
    panels: ["bottom", "inspector"],
    description:
      definition.description || `${title}, a UI/UX Engine ${isBlock ? "block" : "component"}.`,
    body: (
      <Island
        name="workbench"
        className="contents"
        props={workbenchProps(definition, contract, origin, data, path)}
        content={{
          intro: (
            <>
              <div className="page-bar">
                <div>
                  <p className="eyebrow">
                    <a href={href(path, isBlock ? "/blocks/" : "/components/")}>
                      {isBlock ? "Blocks" : "Components"}
                    </a>{" "}
                    · <Identity definition={definition} />
                  </p>
                  <h1>{title}</h1>
                </div>
                <ul className="page-actions" aria-label={`${title} links`}>
                  <li>
                    {pro ? (
                      <a href={href(path, "/pro/")}>Get Pro</a>
                    ) : (
                      <a
                        href={`${REPOSITORY_URL}/tree/main/${
                          isBlock
                            ? `registry/blocks/${folder}`
                            : `packages/components/src/${folder}`
                        }`}
                      >
                        Source
                      </a>
                    )}
                  </li>
                  {isBlock && item ? (
                    <li>
                      <a href={href(path, `/r/${item.name}.json`)}>Registry item</a>
                    </li>
                  ) : null}
                </ul>
              </div>
              <p className="lead">{definition.description}</p>
            </>
          ),
          reference: (
            <>
              {pro ? null : (
                <Section title="Every variant and state" id="preview">
                  <p>
                    Every variant in every state, drawn by the same definition that the Figma sync
                    and the tests use.
                  </p>
                  <Island name="matrix" props={{ id: definition.id }} />
                </Section>
              )}

              <Section title="Install" id="install">
                {pro ? (
                  <p>
                    This block is part of <a href={href(path, "/pro/")}>Pro</a>, so installing it
                    needs a membership. Sign in once on each computer, then add it.
                  </p>
                ) : null}
                {definition.install ? (
                  <CodeBlock code={definition.install} language="bash" />
                ) : null}
                {isBlock ? (
                  <p>
                    The CLI copies the block's files into <code>src/blocks/{folder}/</code> and
                    records them in <code>uiuxengine.lock.json</code>.{" "}
                    {pro ? (
                      <>
                        They work without an account, and you can edit them, under the{" "}
                        <a href={href(path, "/legal/pro-license/")}>Pro License Agreement</a>.
                      </>
                    ) : (
                      "The files are yours to edit."
                    )}{" "}
                    Upgrading with <code>upgrade</code> keeps your edits. See{" "}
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
                      Agents describe interfaces as JSON specs. A spec renders only after it
                      validates against the installed contracts, the approved icons, and the host's
                      actions and destinations.
                      {container
                        ? ` ${title}s render in a ${container.title}, so this spec has some in one.`
                        : null}{" "}
                      {pro
                        ? "This one does once the block is installed."
                        : "Edit it in the Agent tab above, or start from a whole screen there."}
                    </p>
                    <CodeBlock
                      code={JSON.stringify(container?.example ?? example, null, 2)}
                      language="json"
                    />
                  </>
                ) : (
                  <p>
                    Specs can't use {title}: its contract sets <code>specs: false</code>, so spec
                    validation rejects it and the agent index leaves it out. Render it from React.
                  </p>
                )}
                <Disclosure className="schema" label="JSON Schema of the props">
                  <CodeBlock code={JSON.stringify(definition.schema, null, 2)} language="json" />
                </Disclosure>
              </Section>

              {item || pro ? (
                <Section title="Registry item" id="item">
                  <dl className="terms">
                    {item ? (
                      <>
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
                      </>
                    ) : null}
                    <div>
                      <dt>Engine</dt>
                      <dd>
                        <code>{(item ?? pro)?.engineRange}</code>
                      </dd>
                    </div>
                    <div>
                      <dt>License</dt>
                      <dd>
                        {item ? (
                          `${item.license}, free`
                        ) : (
                          <>
                            <a href={href(path, "/legal/pro-license/")}>Pro License Agreement</a>,
                            for members. The contract on this page is public to read, which gives no
                            license to the block.
                          </>
                        )}
                      </dd>
                    </div>
                    {item ? (
                      <div>
                        <dt>Item</dt>
                        <dd>
                          <a href={href(path, `/r/${item.name}.json`)}>{`/r/${item.name}.json`}</a>,
                          in{" "}
                          <a href={href(path, "/docs/registry/")}>item format {item.itemFormat}</a>
                        </dd>
                      </div>
                    ) : null}
                  </dl>
                </Section>
              ) : null}
            </>
          ),
        }}
      />
    ),
  };
}

/** A Pro item, described as the agent index describes the others. */
function proDefinition(item: ProItem): AgentDefinition {
  const { contract } = item;
  return {
    id: contract.id,
    name: contract.name,
    version: contract.version,
    source: "registry",
    description: item.description,
    guidelines: [...(contract.guidelines ?? [])],
    className: componentClass(contract),
    schema: toJSONSchema(contract),
    events: Object.entries(contract.events ?? {}).map(([name, event]) => ({
      name,
      ...(event.description ? { description: event.description } : {}),
      payload: payloadSchema(event.payload),
    })),
    example: item.example,
    install: `npx @uiuxengine/cli login ${PRO_REGISTRY_URL}\nnpx @uiuxengine/cli add ${item.name} --registry ${PRO_REGISTRY_URL}`,
    access: "pro",
  };
}

function indexPage(
  kind: "components" | "blocks",
  pages: readonly { page: Page; definition: AgentDefinition; pro?: ProItem }[],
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
          {pages.map(({ page, definition, pro }) => (
            <li key={page.path} className="card">
              <div className="card-preview">
                {pro ? (
                  <ProImages title={pro.title} images={proImages(path, pro)} />
                ) : (
                  <StaticPreview id={definition.id} />
                )}
              </div>
              <h2>
                <a href={href(path, page.path)}>{page.title}</a>
              </h2>
              <p>{page.description}</p>
              <p className="muted card-meta">
                <Identity definition={definition} />
              </p>
            </li>
          ))}
        </ul>
        <p className="muted">
          {isBlocks
            ? `There ${pages.length === 1 ? "is 1 block" : `are ${pages.length} blocks`} in this preview. More come with each release.`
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
      { item: items.get(definition.id), container: containerOf(definition, definitions) },
      data,
    ),
  }));
  const pro = data.pro.map((item) => {
    const definition = proDefinition(item);
    return { definition, pro: item, page: definitionPage(definition, { pro: item }, data) };
  });
  const components = built.filter(({ definition }) => definition.source === "npm");
  const blocks = [...built.filter(({ definition }) => definition.source === "registry"), ...pro];
  return [
    indexPage("components", components),
    ...components.map(({ page }) => page),
    indexPage("blocks", blocks),
    ...blocks.map(({ page }) => page),
  ];
}
