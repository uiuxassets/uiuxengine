#!/usr/bin/env node
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { parseArgs } from "node:util";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { createServer } from "./server.ts";

const usage = `Usage: uiuxengine-mcp [options]

A read-only MCP server over stdio for a UI/UX Engine project.

Options:
  --cwd <dir>            Project root (default: the current directory)
  --registry <dir|url>   Registry to show items from (default: registry in uiuxengine.config.ts)`;

const { values } = parseArgs({
  options: {
    cwd: { type: "string" },
    registry: { type: "string" },
    help: { type: "boolean", short: "h" },
  },
});

if (values.help) {
  console.log(usage);
} else {
  const { version } = JSON.parse(
    readFileSync(new URL("../package.json", import.meta.url), "utf8"),
  ) as { version: string };
  const server = createServer({
    root: resolve(values.cwd ?? process.cwd()),
    version,
    ...(values.registry ? { registry: values.registry } : {}),
  });
  await server.connect(new StdioServerTransport());
}
