import react from "@vitejs/plugin-react";
import { defaultClientConditions, defaultServerConditions, defineConfig } from "vite";
import { RESERVED_PATHS } from "./scripts/headers.ts";

const source = "@uiuxengine/source";

/** A local account service, which `pnpm site:serve` puts on the site's own origin (ADR 0056). */
const service = process.env.SITE_SERVICE;

export default defineConfig({
  plugins: [react()],
  // Relative asset URLs, so the output works under any host or path.
  base: "./",
  resolve: { conditions: [source, ...defaultClientConditions] },
  ssr: {
    resolve: { conditions: [source, ...defaultServerConditions] },
    // Workspace sources are TypeScript, and @uiuxicons/react uses extensionless ESM imports.
    noExternal: [/^@uiuxengine\//, /^@uiuxicons\//],
  },
  build: { assetsDir: "assets" },
  preview: service
    ? { proxy: Object.fromEntries(RESERVED_PATHS.map((path) => [path, service])) }
    : {},
});
