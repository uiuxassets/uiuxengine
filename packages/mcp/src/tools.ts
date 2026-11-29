import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { type AgentDefinition, addCommand, fileHash, type RegistryIndex } from "@uiuxengine/cli";
import { type Issue, type JsonSchema, resolveComponentId, validateSpec } from "@uiuxengine/core";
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

const icons = new Map(catalog.icons.map((icon) => [icon.name, new Set<string>(icon.variants)]));

function registryItems(state: ProjectState): IndexEntry[] {
  return state.registry?.index.items ?? [];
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
      "Lists every component and block definition: the ones the project has installed, which specs and code may use, and the ones only available in its registry.",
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
        ],
      };
    },
  },
  {
    name: "get_definition",
    title: "Get a definition",
    description:
      "Gets one definition by id or Engine alias: description, usage guidelines, the JSON Schema of its props, the events it reports with their payloads, the state a spec may set, an example spec, its CSS class and how to install it, and whether the project has it.",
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
        note: "The project doesn't have this yet. Install it before using it in code or specs.",
      };
    },
  },
  {
    name: "list_registry_items",
    title: "List registry items",
    description:
      "Lists the items of the project's registry, with which ones are installed, at which version, and whether an upgrade is available: whether the registry's content (files, npm packages, required items, icons, license or definition files) differs from what was installed.",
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
            ? { installedVersion: locked.version, upgradeAvailable: locked.hash !== item.hash }
            : { install: installCommand(state, item) }),
        };
      }),
    }),
  },
  {
    name: "get_registry_item",
    title: "Get a registry item",
    description:
      "Gets one registry item by name: the files it copies into its folder in the project's blocks folder, the npm packages they import, the Engine versions it was made for, its icons, license and access, and the project's installed state: whether an upgrade is available, which means its content differs from what was installed, and which installed files have been edited.",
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
              upgradeAvailable: locked.hash !== item.hash,
              editedFiles: editedFiles(state, item.id),
            }
          : { install: installCommand(state, item) }),
      };
    },
  },
  {
    name: "validate_spec",
    title: "Validate a spec",
    description:
      "Validates a declarative spec against the project's installed definitions and the UI/UX Icons catalog, and returns the normalized component ids or the issues.",
    inputSchema: {
      type: "object",
      properties: {
        spec: {
          description:
            "One spec node or a list of them: { component, key?, props?, state?, slots?, events? }.",
        },
        actions: {
          type: "array",
          items: { type: "string" },
          description: "Action names the host registers. Without it, any action name is accepted.",
        },
      },
      required: ["spec"],
      additionalProperties: false,
    },
    run: (state, args) => {
      const actions = Array.isArray(args.actions) ? new Set(args.actions.map(String)) : undefined;
      const { style, weight } = state.manifest.icons.defaults;
      const result = validateSpec(args.spec, {
        components: state.manifest.components.map(({ contract }) => contract),
        hasIcon: (id) => icons.get(id)?.has(`${style}-${weight}`) ?? false,
        hasAction: (name) => actions?.has(name) ?? true,
        records: state.manifest.records,
      });
      if (result.ok) {
        return { ok: true, components: result.value.map(({ component }) => component) };
      }
      const available = new Map(registryItems(state).map((item) => [item.id, item]));
      return {
        ok: false,
        issues: result.issues.map((issue: Issue) => {
          if (issue.code !== "unknown_component") return issue;
          const named = valueAt(args.spec, issue.path);
          const item =
            typeof named === "string" ? available.get(resolveComponentId(named)) : undefined;
          return item
            ? { ...issue, hint: `Available in the registry: ${installCommand(state, item)}` }
            : issue;
        }),
      };
    },
  },
];
