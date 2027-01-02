# 0018: Agent access through generated indexes and a read-only MCP server

## Status

Accepted. `pnpm generate` writes the registry's agent index and `llms.txt`, `@uiuxengine/mcp` answers from a project's installed definitions and its registry, and the Empty State renders from the index's example spec through `SpecRenderer`.

## Context

Coding agents write the code and specs that use the Engine. They need to know which components a project has, what their props accept, how a valid spec looks, and which blocks a registry offers that the project hasn't installed. [ADR 0008](0008-one-serializable-manifest.md) made the manifest the one description of a project's components, and [ADR 0017](0017-registry-items.md) made registry items the description of what a project can add.

Hand-written agent docs drift from both. An agent that confuses a block the registry offers with one the project has writes specs that fail validation, or code that imports files that aren't there. And a tool an agent can call is a tool that can change a project, unless it can't by construction.

## Decision

- **The agent index is derived.** `agentIndex(manifest, items)` in `@uiuxengine/cli` lists every definition of a manifest with its id, alias, version, description, guidelines, CSS class, the JSON Schema of its props, an example spec and how to install it. The example is built from the design's placeholders, so it is valid and realistic, and tests validate every example. `llmsTxt` renders the same index as an `llms.txt`, after the guide for whole screens ([ADR 0072](0072-screen-guide.md)). Nothing about a definition is written by hand: contracts, the manifest and registry items are the only inputs.
- **Each definition has a source:** `npm` for the Engine's own components, `registry` for a definition installed from a registry item, `project` for the project's own definition sets. Access appears only on registry definitions, copied from the item, and is never more than information ([ADR 0017](0017-registry-items.md)).
- **The registry publishes its index.** `pnpm generate` writes `registry/generated/agents.json` and `llms.txt` next to the items, for a project with every block installed, so an agent can see an available block's schema and example before it is installed.
- **`@uiuxengine/mcp` is a local, read-only MCP server** over stdio (`uiuxengine-mcp --cwd <project>`). Every call reads the project again: the manifest that `uiuxengine generate` would write, `uiuxengine.lock.json`, the installed files and the configured registry. It has six tools, all annotated `readOnlyHint`:

| Tool                  | Returns                                                                                        |
| --------------------- | ---------------------------------------------------------------------------------------------- |
| `list_definitions`    | Every definition specs can use, `installed` or `available` (only in the registry)              |
| `get_definition`      | One definition by id or alias, with its schema and example, and files edited since install     |
| `list_registry_items` | The registry's items, with the installed version and whether a newer revision exists           |
| `get_registry_item`   | One item's files, targets, packages, Engine range, icons, license and access                   |
| `get_screen_guide`    | How to put a screen together, with example specs ([ADR 0072](0072-screen-guide.md))            |
| `validate_spec`       | The normalized ids of a valid spec, or its issues, with how to install a missing registry item |

- **Specs decide what is listed.** `list_definitions` leaves out components whose contracts keep them out of specs ([ADR 0036](0036-spec-eligibility.md)). `validate_spec` takes the host's actions as objects with `allowAgent` and a payload, and an `author` ([ADR 0031](0031-action-provenance-and-binding.md)).
- **Installed and available stay separate.** `validate_spec` validates against installed definitions only. A spec naming a block the project hasn't added fails, with the `uiuxengine add` command as a hint. No tool installs, generates or writes; the commands they return are for the agent's own shell, where the user sees and approves them.
- **The MCP SDK is the one new dependency.** `@modelcontextprotocol/sdk` (1.32) implements the protocol, its transports and its schema checks, which are not worth owning. The server uses its low-level `Server` with JSON Schema inputs, the same JSON Schema the contracts already produce, so tools don't need a schema library of their own ([ADR 0003](0003-own-contract-vocabulary.md)). Only `@uiuxengine/mcp` depends on it.

## Consequences

- An agent sees what the CLI and the renderer see. Adding a block, editing an installed definition or adding a project set changes the index and the tools' answers without new docs.
- The server is safe to give any agent: it reads the project, and the registry it is configured with, and nothing else. It does run the project's code, because it imports `uiuxengine.config.ts` and the block definitions to know what is installed, so it belongs in projects the user trusts, like any dev tool.
- Registry content reaches the agent only after the CLI's checks: item names and ids match their patterns, so an install command the server suggests can't carry shell syntax, and the command uses the CLI's scoped package name, never a bin name anyone could register on npm.
- A remote or authenticated MCP server is out of scope. One later uses the same tools over another transport, and checks access where a registry server would.
- The SDK brings its own transitive dependencies, about a hundred packages at 1.32. They stay out of `core`, `tokens`, `components` and `react`, which a boundary test keeps independent of `@uiuxengine/mcp`. If the count becomes a supply-chain concern, the server can speak the stdio protocol without the SDK; revisit when the SDK's dependencies change.
