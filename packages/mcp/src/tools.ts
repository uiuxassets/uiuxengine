import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import {
  type AgentDefinition,
  addCommand,
  fileHash,
  isOlder,
  type LockedItem,
  type RegistryIndex,
} from "@uiuxengine/cli";
import { screenGuide } from "@uiuxengine/components";
import {
  type Issue,
  type JsonSchema,
  type PayloadDef,
  resolveComponentId,
  type SpecAction,
  type SpecDestination,
  specRegistry,
  validateSpec,
} from "@uiuxengine/core";
import catalog from "@uiuxicons/core/uiuxicons.json" with { type: "json" };
import type { ProjectState } from "./project.ts";

/**
 * `installed`: the project has it, from npm, the lockfile or its own definitions, and specs may
 * use it. `available`: only the registry has it, and a project has to add it first.
 */
export type Status = "installed" | "available";

/** A read-only tool: its name, what it does and its input, for any MCP host. */
export interface Tool {
  name: string;
  title: string;
  description: string;
  inputSchema: JsonSchema & { type: "object" };
  run: (state: ProjectState, args: Record<string, unknown>) => unknown;
}

type IndexEntry = RegistryIndex["items"][number];

const iconNames = new Set(catalog.icons.map((icon) => icon.name));
const iconCombinations = new Set(
  catalog.variants.flatMap((variant) => catalog.weights.map((weight) => `${variant}-${weight}`)),
);

const NOT_INSTALLED =
  "The project doesn't have this yet. Install it before using it in code or specs.";

/** Whether `upgrade` would change an installed item. It never goes back on its own (ADR 0060). */
const hasUpgrade = (locked: LockedItem, item: { hash: string; version: string }) =>
  locked.hash !== item.hash && !isOlder(item.version, locked.version);

function registryItems(state: ProjectState): IndexEntry[] {
  return state.registry?.index.items ?? [];
}

/** Definitions the registry lists and another one serves, without those the registry has itself. */
function catalogued(state: ProjectState): AgentDefinition[] {
  const own = new Set(registryItems(state).map(({ id }) => id));
  return (state.registry?.catalogue?.definitions ?? []).filter(({ id }) => !own.has(id));
}

function installCommand(state: ProjectState, item: IndexEntry): string {
  return addCommand(item.name, state.registry?.location);
}

/** Files of an installed item that differ from what the CLI wrote, relative to the project. */
function editedFiles(state: ProjectState, id: string): string[] | undefined {
  const locked = state.lock.items[id];
  if (!locked) return undefined;
  return Object.entries(locked.files)
    .filter(([path, hash]) => {
      const file = join(state.root, path);
      return !existsSync(file) || fileHash(readFileSync(file, "utf8")) !== hash;
    })
    .map(([path]) => path);
}

function summary(definition: AgentDefinition) {
  const {
    schema: _schema,
    example: _example,
    guidelines: _guidelines,
    events: _events,
    state: _state,
    ...rest
  } = definition;
  return rest;
}

function stringArg(args: Record<string, unknown>, name: string): string {
  const value = args[name];
  if (typeof value !== "string" || value === "") throw new Error(`${name} must be a string.`);
  return value;
}

/** The value at an issue's dot path. */
function valueAt(value: unknown, path: string): unknown {
  return path
    .split(".")
    .filter(Boolean)
    .reduce<unknown>(
      (current, key) =>
        typeof current === "object" && current !== null
          ? (current as Record<string, unknown>)[key]
          : undefined,
      value,
    );
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** The payload fields a binding's fit reads, checked, so a malformed one is reported, not run. */
function payloadArg(value: unknown, at: string): PayloadDef {
  if (!isRecord(value)) throw new Error(`${at} must be an object of payload fields.`);
  for (const [name, field] of Object.entries(value)) {
    const valid =
      isRecord(field) &&
      typeof field.kind === "string" &&
      ["required", "nullable"].every(
        (key) => field[key] === undefined || typeof field[key] === "boolean",
      ) &&
      (field.kind !== "enum" ||
        (Array.isArray(field.values) && field.values.every((v) => typeof v === "string")));
    if (!valid) {
      throw new Error(
        `${at}.${name} must be a field in the prop vocabulary, such as { "kind": "text", "nullable": true }.`,
      );
    }
  }
  return value as PayloadDef;
}

/** The actions a host registers, by name, from `validate_spec`'s `actions`. */
function actionsArg(value: unknown): Record<string, SpecAction> {
  if (value === undefined) return {};
  if (!Array.isArray(value)) throw new Error("actions must be an array.");
  const actions: Record<string, SpecAction> = {};
  value.forEach((entry, index) => {
    if (!isRecord(entry) || typeof entry.name !== "string" || entry.name === "") {
      throw new Error(`actions.${index} must be an object with a name.`);
    }
    if (entry.allowAgent !== undefined && typeof entry.allowAgent !== "boolean") {
      throw new Error(`actions.${index}.allowAgent must be a boolean.`);
    }
    actions[entry.name] = {
      allowAgent: entry.allowAgent === true,
      ...(entry.payload !== undefined
        ? { payload: payloadArg(entry.payload, `actions.${index}.payload`) }
        : {}),
    };
  });
  return actions;
}

/** The destinations a host registers, by name, from `validate_spec`'s `destinations`. */
function destinationsArg(value: unknown): Record<string, SpecDestination> {
  if (value === undefined) return {};
  if (!Array.isArray(value)) throw new Error("destinations must be an array.");
  const destinations: Record<string, SpecDestination> = {};
  value.forEach((entry, index) => {
    if (!isRecord(entry) || typeof entry.name !== "string" || entry.name === "") {
      throw new Error(`destinations.${index} must be an object with a name.`);
    }
    if (entry.allowAgent !== undefined && typeof entry.allowAgent !== "boolean") {
      throw new Error(`destinations.${index}.allowAgent must be a boolean.`);
    }
    destinations[entry.name] = { allowAgent: entry.allowAgent === true };
  });
  return destinations;
}

function registryStatus(state: ProjectState) {
  return {
    ...(state.registry ? { registry: state.registry.location } : {}),
    ...(state.registryProblem ? { registryProblem: state.registryProblem } : {}),
  };
}

export const tools: readonly Tool[] = [
  {
    name: "list_definitions",
    title: "List definitions",
    description:
      'Lists the component and block definitions for specs: the ones the project has installed, which specs may use, and the ones only its registry has, which the project has to add first. Those with access "pro" need a UI/UX Engine Pro membership. Components whose contracts keep them out of specs, such as Tab List, aren\'t listed.',
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    run: (state) => {
      const installed = new Set(state.installed.definitions.map(({ id }) => id));
      return {
        engineVersion: state.manifest.engineVersion,
        ...registryStatus(state),
        definitions: [
          ...state.installed.definitions.map((definition) => ({
            ...summary(definition),
            status: "installed" as Status,
          })),
          ...registryItems(state)
            .filter((item) => !installed.has(item.id))
            .map((item) => ({
              id: item.id,
              name: item.name,
              version: item.version,
              source: "registry",
              description: item.description,
              install: installCommand(state, item),
              access: item.access,
              status: "available" as Status,
            })),
          ...catalogued(state)
            .filter((definition) => !installed.has(definition.id))
            .map((definition) => ({ ...summary(definition), status: "available" as Status })),
        ],
      };
    },
  },
  {
    name: "get_definition",
    title: "Get a definition",
    description:
      "Gets one definition by id or Engine alias: description, usage guidelines, the JSON Schema of its props, the events it reports with their payloads, the state a spec may set or follow, an example spec, its CSS class and how to install it, and whether the project has it.",
    inputSchema: {
      type: "object",
      properties: { id: { type: "string", description: "A full id, or an Engine alias." } },
      required: ["id"],
      additionalProperties: false,
    },
    run: (state, args) => {
      const id = resolveComponentId(stringArg(args, "id"));
      const installed = state.installed.definitions.find((definition) => definition.id === id);
      if (installed) {
        const edited = editedFiles(state, id);
        return {
          ...installed,
          status: "installed",
          ...(edited
            ? { installedVersion: state.lock.items[id]?.version, editedFiles: edited }
            : {}),
        };
      }
      const item = registryItems(state).find((candidate) => candidate.id === id);
      const listed = catalogued(state).find((definition) => definition.id === id);
      if (!item && listed) {
        const membership =
          listed.access === "pro"
            ? " It is a Pro block, so a person with a membership first signs in to the registry its install command names, with `npx @uiuxengine/cli login <registry>`."
            : "";
        return { ...listed, status: "available", note: `${NOT_INSTALLED}${membership}` };
      }
      if (!item) throw new Error(`Neither the project nor its registry has "${id}".`);
      const published = state.registry?.agents?.definitions.find((entry) => entry.id === id);
      return {
        ...(published ?? {
          id,
          name: item.name,
          version: item.version,
          source: "registry",
          description: item.description,
        }),
        install: installCommand(state, item),
        access: item.access,
        status: "available",
        note: NOT_INSTALLED,
      };
    },
  },
  {
    name: "list_registry_items",
    title: "List registry items",
    description:
      "Lists the items of the project's registry, with which ones are installed, at which version, and whether an upgrade is available: whether the registry's content (files, npm packages, required items, icons, license or definition files) differs from what was installed, in a version that isn't older.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    run: (state) => ({
      ...registryStatus(state),
      items: registryItems(state).map((item) => {
        const locked = state.lock.items[item.id];
        return {
          name: item.name,
          id: item.id,
          title: item.title,
          description: item.description,
          version: item.version,
          access: item.access,
          status: (locked ? "installed" : "available") as Status,
          ...(locked
            ? { installedVersion: locked.version, upgradeAvailable: hasUpgrade(locked, item) }
            : { install: installCommand(state, item) }),
        };
      }),
    }),
  },
  {
    name: "get_registry_item",
    title: "Get a registry item",
    description:
      "Gets one registry item by name: the files it copies into its folder in the project's blocks folder, the npm packages they import, the Engine versions it was made for, its icons, license and access, and the project's installed state: whether an upgrade is available, which means its content differs from what was installed, in a version that isn't older, and which installed files have been edited.",
    inputSchema: {
      type: "object",
      properties: {
        name: { type: "string", description: "The item's name, such as empty-state." },
      },
      required: ["name"],
      additionalProperties: false,
    },
    run: (state, args) => {
      const name = stringArg(args, "name");
      const item = registryItems(state).find((candidate) => candidate.name === name);
      if (!item) throw new Error(`The registry has no item "${name}".`);
      const locked = state.lock.items[item.id];
      return {
        ...item,
        status: locked ? "installed" : "available",
        ...(locked
          ? {
              installedVersion: locked.version,
              upgradeAvailable: hasUpgrade(locked, item),
              editedFiles: editedFiles(state, item.id),
            }
          : { install: installCommand(state, item) }),
      };
    },
  },
  {
    name: "get_screen_guide",
    title: "Get the screen guide",
    description:
      "Gets how to put a whole screen together from Engine components: guidelines for its order, layout, lists and forms, and example specs that follow them. Read it before writing a screen, and learn the structure from the examples, not their subject.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    run: () => screenGuide,
  },
  {
    name: "validate_spec",
    title: "Validate a spec",
    description:
      "Validates a declarative spec against the project's installed definitions, the UI/UX Icons catalog and the actions and destinations the host registers, and returns the normalized component ids or the issues. It is advisory: the host's SpecRenderer validates again with its own actions, destinations and author.",
    inputSchema: {
      type: "object",
      properties: {
        spec: {
          description:
            "One spec node or a list of them: { component, key?, shared?, props?, state?, slots?, events? }. shared names state for a node and everything below it. A state follows it with { shared: name }, an event sets it with set, and an action's payload reads it.",
        },
        actions: {
          type: "array",
          items: {
            type: "object",
            properties: {
              name: { type: "string", description: "The action's name, such as analysis.run." },
              allowAgent: {
                type: "boolean",
                description: "Whether an agent may cause it. Defaults to false.",
              },
              payload: {
                type: "object",
                description:
                  'What it takes, in the prop vocabulary: { "value": { "kind": "text", "nullable": true } }. Absent when it takes none.',
              },
            },
            required: ["name"],
            additionalProperties: false,
          },
          description:
            "The actions the host registers. An event may bind only these; without it, no binding is valid.",
        },
        destinations: {
          type: "array",
          items: {
            type: "object",
            properties: {
              name: {
                type: "string",
                description: "The destination's name, such as docs.installation.",
              },
              allowAgent: {
                type: "boolean",
                description: "Whether an agent's spec may name it. Defaults to false.",
              },
            },
            required: ["name"],
            additionalProperties: false,
          },
          description:
            "The destinations the host registers. A link's href may name only these, never a URL; without it, no link is valid.",
        },
        author: {
          type: "string",
          enum: ["agent", "host"],
          description:
            "Who writes the spec, as the host will render it. An agent's spec may bind only allowAgent actions and name only allowAgent destinations, and a dialog in it opens only through a person's activation. Defaults to agent.",
        },
      },
      required: ["spec"],
      additionalProperties: false,
    },
    run: (state, args) => {
      const { author } = args;
      if (author !== undefined && author !== "agent" && author !== "host") {
        throw new Error('author must be "agent" or "host".');
      }
      const { variant, weight } = state.manifest.icons.defaults;
      const result = validateSpec(
        args.spec,
        specRegistry({
          components: state.manifest.components.map(({ contract }) => contract),
          icons: (id) => iconNames.has(id) && iconCombinations.has(`${variant}-${weight}`),
          actions: actionsArg(args.actions),
          destinations: destinationsArg(args.destinations),
          ...(author ? { author } : {}),
          records: state.manifest.records,
        }),
      );
      if (result.ok) {
        return { ok: true, components: result.value.map(({ component }) => component) };
      }
      const available = new Map([
        ...catalogued(state).map(({ id, install, access }) => {
          const what = access === "pro" ? "A Pro block" : "Available elsewhere";
          return [id, install ? `${what}: ${install}` : what] as const;
        }),
        ...registryItems(state).map(
          (item) => [item.id, `Available in the registry: ${installCommand(state, item)}`] as const,
        ),
      ]);
      return {
        ok: false,
        issues: result.issues.map((issue: Issue) => {
          if (issue.code !== "unknown_component") return issue;
          const named = valueAt(args.spec, issue.path);
          const hint =
            typeof named === "string" ? available.get(resolveComponentId(named)) : undefined;
          return hint ? { ...issue, hint } : issue;
        }),
      };
    },
  },
];
