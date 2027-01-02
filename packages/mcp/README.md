# @uiuxengine/mcp

A read-only, local [MCP](https://modelcontextprotocol.io) server that shows coding agents a [UI/UX Engine](https://uiuxengine.com) project: its installed components and blocks, what its registry offers, each definition's schema and example spec, and validation of specs before they render.

> Early preview. APIs may change before 1.0.

Add it to your agent's MCP configuration:

```json
{
  "mcpServers": {
    "uiuxengine": { "command": "npx", "args": ["@uiuxengine/mcp", "--cwd", "."] }
  }
}
```

Tools: `list_definitions`, `get_definition`, `list_registry_items`, `get_registry_item`, `get_screen_guide` and `validate_spec`. None of them writes a file or installs anything; agents run the `uiuxengine` commands the server suggests.

The server loads your project's `uiuxengine.config.ts` and block definitions, so it runs your project's code. Use it in projects you trust. It reads a registry only when your project configures one, and makes no network request otherwise.

See [Agents and MCP](https://uiuxengine.com/docs/agents/).

MIT licensed. "UI/UX Engine" is a trademark of Basic Atom; see [TRADEMARKS.md](https://github.com/uiuxassets/uiuxengine/blob/main/TRADEMARKS.md).
