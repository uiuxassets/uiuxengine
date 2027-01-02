import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { CallToolRequestSchema, ListToolsRequestSchema } from "@modelcontextprotocol/sdk/types.js";
import { type ProjectOptions, readProject } from "./project.ts";
import { tools } from "./tools.ts";

export const SERVER_NAME = "uiuxengine";

export interface ServerOptions extends ProjectOptions {
  /** The project's root folder. */
  root: string;
  version: string;
}

/**
 * An MCP server over one project. Every tool only reads: the manifest, the lockfile, the project's
 * files and the registry, again on each call, and none writes a file or installs anything.
 */
export function createServer({ root, version, ...options }: ServerOptions): Server {
  const server = new Server(
    { name: SERVER_NAME, version },
    {
      capabilities: { tools: {} },
      instructions:
        "Use these tools to see which UI/UX Engine components and blocks the project has, how to use them, and what its registry offers. Read get_screen_guide before writing a whole screen. Validate a spec with validate_spec before handing it to a renderer. The tools never change the project; install with the commands they return.",
    },
  );

  server.setRequestHandler(ListToolsRequestSchema, () => ({
    tools: tools.map(({ name, title, description, inputSchema }) => ({
      name,
      title,
      description,
      inputSchema,
      annotations: { title, readOnlyHint: true, idempotentHint: true, openWorldHint: false },
    })),
  }));

  server.setRequestHandler(CallToolRequestSchema, async ({ params }) => {
    const tool = tools.find(({ name }) => name === params.name);
    if (!tool) {
      return { isError: true, content: [{ type: "text", text: `No tool "${params.name}".` }] };
    }
    try {
      const state = await readProject(root, options);
      const result = tool.run(state, params.arguments ?? {});
      return {
        content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
        structuredContent: result as Record<string, unknown>,
      };
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      return { isError: true, content: [{ type: "text", text: message }] };
    }
  });

  return server;
}
