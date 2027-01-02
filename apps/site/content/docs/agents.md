# Agents and MCP

Coding agents learn the Engine from the same definitions as everyone else: a schema and an example for every component, through `llms.txt`, a registry index and a local MCP server. Agents in your app describe interfaces as JSON specs, which render only after they validate.

## llms.txt

[`/llms.txt`](/llms.txt) describes every component and block for language models: what it's for, its usage guidelines, how to install it and an example spec, with links to these docs. Each release's registry has its own, at `/r/v/<version>/llms.txt`.

The same information as JSON, with each definition's JSON Schema, is in [`/r/agents.json`](/r/agents.json).

## The MCP server

`@uiuxengine/mcp` is a local [MCP](https://modelcontextprotocol.io) server that shows an agent your project. Add it to your agent's MCP configuration:

```json
{
  "mcpServers": {
    "uiuxengine": { "command": "npx", "args": ["@uiuxengine/mcp", "--cwd", "."] }
  }
}
```

| Tool                  | What it returns                                                                                    |
| --------------------- | -------------------------------------------------------------------------------------------------- |
| `list_definitions`    | The components and blocks specs can use, the project's and the registry's other ones               |
| `get_definition`      | One definition: guidelines, the JSON Schema of its props, an example spec, its class               |
| `list_registry_items` | The registry's blocks, which ones the project has and whether a newer one exists                   |
| `get_registry_item`   | One block: the files it copies, the packages they import, the Engine versions it fits              |
| `get_screen_guide`    | How to put a whole screen together, with example specs to learn from                               |
| `validate_spec`       | Whether a spec is valid for the project and the actions and destinations you name, with each issue |

The server only reads. It never writes a file or installs anything: to add a block, the agent runs the CLI command the server returns, which you can review like any other command.

It makes no network request unless your project names a registry, in `uiuxengine.config.ts` or with `--registry`. To show the agent the blocks of your Engine version on uiuxengine.com:

```json
{
  "mcpServers": {
    "uiuxengine": {
      "command": "npx",
      "args": ["@uiuxengine/mcp", "--cwd", ".", "--registry", "https://uiuxengine.com/r/v/0.13.0"]
    }
  }
}
```

With `https://uiuxengine.com/r`, the address of the latest release, the agent also sees the Pro blocks, marked `"access": "pro"`, with their props, guidelines and an example. Installing one needs a [Pro membership](/pro/).

The server loads your project's `uiuxengine.config.ts` and block files, so it runs your project's code. Use it in projects you trust.

## Specs

A spec is JSON that describes an interface with your installed components:

```json
{
  "component": "uiux.empty-state",
  "props": { "title": "No reports yet", "description": "Reports you create appear here." },
  "slots": {
    "icon": { "type": "icon", "id": "inbox" },
    "action": {
      "component": "uiux.button",
      "props": { "variant": "primary", "label": "Create report" },
      "events": { "press": { "action": "reports.create" } }
    }
  }
}
```

Components are named by their full id. Engine components also accept a short alias, such as `button`. A spec is one node or an array of nodes.

## Lay out a screen

A `stack` holds any components, in a column or a row, and `heading` and `text` say what they are for. `shared` names state that several nodes use: a field shows it, a press sets it, and an action takes it.

```json
{
  "component": "stack",
  "shared": { "email": "", "inviting": false },
  "slots": {
    "items": [
      { "component": "heading", "props": { "text": "Team", "level": "title" } },
      {
        "component": "button",
        "props": { "label": "Invite a teammate" },
        "events": { "press": { "set": { "inviting": true } } }
      },
      {
        "component": "dialog",
        "props": { "title": "Invite a teammate" },
        "state": { "open": { "shared": "inviting" } },
        "slots": {
          "content": [
            {
              "component": "field",
              "props": { "label": "Email" },
              "slots": {
                "control": {
                  "component": "input",
                  "props": { "type": "email" },
                  "state": { "value": { "shared": "email" } }
                }
              }
            }
          ],
          "actions": [
            {
              "component": "button",
              "props": { "label": "Send", "variant": "primary" },
              "events": {
                "press": {
                  "action": "team.invite",
                  "payload": { "email": { "shared": "email" } },
                  "set": { "inviting": false }
                }
              }
            }
          ]
        }
      }
    ]
  }
}
```

- **Shared state reaches the node that declares it and everything below it.** A binding sends the payload as it was before `set` changes anything. There are no expressions, conditions or templates.
- **An agent's dialog opens only when a person activates something,** such as a Button's press. It starts closed, and a person can always leave it.
- **One press can send several fields.** So `allowAgent` on an action that takes personal data is a decision about everything a person may type on a screen the agent wrote. Leave it out when the agent shouldn't choose what is asked.
- **Headings continue your page's.** A `title` is an `h2` unless you say otherwise: put `<HeadingLevelProvider level={3}>` from `@uiuxengine/react` around the renderer when the page already has an `h2` above it.

How a good screen is put together, from its first bar to the rows of a list, is in the screen guide: `get_screen_guide` in the MCP server, and **Screens** in [llms.txt](/llms.txt). In your own prompt, use `screenGuide` from `@uiuxengine/components`, which is plain data.

Every component and block page has an **Agent** tab in its bottom panel, with whole screens to edit and the instructions to give an agent.

## Render specs in your app

`SpecRenderer` renders a spec with your production components, only after the whole spec validates against what your app controls: the components you pass, the icons in your catalog, and the actions and destinations you register.

```tsx
import { defineReactComponent, IconCatalogProvider } from "@uiuxengine/react";
import { createActionRegistry, SpecRenderer } from "@uiuxengine/react/runtime";
import { IconInbox } from "@uiuxicons/react/icons/inbox";
import { emptyStateContract } from "./blocks/empty-state/empty-state.contract.ts";
import { EmptyState } from "./blocks/empty-state/empty-state.tsx";

const components = [defineReactComponent({ contract: emptyStateContract, component: EmptyState })];

const actions = createActionRegistry({
  "reports.create": {
    description: "Creates a report.",
    allowAgent: true,
    handler: ({ source, author }) => createReport({ source, author }),
  },
});

export function AgentView({ spec }: { spec: unknown }) {
  return (
    <IconCatalogProvider icons={{ inbox: IconInbox }}>
      <SpecRenderer spec={spec} actions={actions} components={components} />
    </IconCatalogProvider>
  );
}
```

- **Nothing partial.** A spec with any issue renders nothing, or the `fallback` you pass, which receives the issues.
- **Actions are yours.** A press in a spec dispatches a named action, never code. A person's press reaches the handler; an agent can dispatch an action itself only if it's marked `allowAgent`.
- **An agent's spec binds only what an agent may cause.** `SpecRenderer` treats a spec as written by an agent unless you pass `author="host"`. An agent's spec can bind only actions marked `allowAgent`, because the agent chose the label and placement a person presses, and any other action is reported as unknown. The handler gets `author` as well as `source`, so it can ask a person to confirm a press on an interface an agent wrote. Pass `author="host"` only for specs your own code wrote.
- **Outcomes reach you.** `onActionOutcome` is called when each dispatch settles, with the action, the event, the node and the result. Without it, a failed dispatch is logged in development.
- **You can find a node's element.** With `markNodes`, every node that has a `key` carries it on its root element as `data-uiux-node`, so you can scroll to what an agent changed or point at it. Your own components need to pass data attributes on to their root.
- **Icons are approved.** A spec can only use icons in the nearest `IconCatalogProvider`.
- **Links go where you allow.** The `href` of a Link or a LinkButton in a spec names a destination you register, never a URL. Register them with `createDestinationRegistry({ "docs.installation": { href: "/docs/installation/", description: "How to install the Engine.", allowAgent: true } })` and pass them as `destinations`. An agent's spec can name only destinations marked `allowAgent`, and any other name is reported as unknown. A destination you remove after a spec validated renders as text, not a link.

## State and payloads

A component that holds state, such as a Select, takes its initial value from the spec, and its events carry a payload to the action they're bound to:

```json
{
  "component": "select",
  "key": "period",
  "props": { "accessibleLabel": "Period" },
  "state": { "value": "month" },
  "slots": {
    "options": [
      { "component": "option", "props": { "value": "week", "label": "This week" } },
      { "component": "option", "props": { "value": "month", "label": "This month" } }
    ]
  },
  "events": { "valueChange": { "action": "report.setPeriod" } }
}
```

```tsx
import { prop } from "@uiuxengine/core";
import { createActionRegistry } from "@uiuxengine/react/runtime";

const actions = createActionRegistry({
  "report.setPeriod": {
    description: "Sets the period the report covers.",
    payload: { value: prop.text({ nullable: true }) },
    allowAgent: true,
    handler: ({ payload }) => setPeriod(payload.value),
  },
});
```

- **The renderer holds the state.** A person's choice shows at once, without a round trip through your app. The state belongs to the node's identity, its `key` or else its position, so it survives when an agent sends a new spec, and goes when the node does. A new spec replaces it only by giving a different value.
- **Payloads are checked.** Every dispatch is validated against the action's `payload`, from a person, an agent or your own code, and an action without one takes no payload. Validation spots a binding whose event doesn't carry what the action needs before anything renders.
- **Authorization comes first.** An agent that isn't allowed to dispatch an action is refused, however valid its payload.

`describeRuntime` from `@uiuxengine/react/runtime` returns all of it as JSON: your components with their events, payloads and the state a spec may set, the actions the spec's author may bind with their payloads (pass `author: "host"` to list them all), your icons, and a JSON Schema for a whole spec restricted to them, ready to put in an agent's prompt or tool definition.

Edit a spec in the Agent tab of the [Empty State](/blocks/empty-state/) page to see validation at work.
