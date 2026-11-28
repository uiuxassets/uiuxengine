import react from "@vitejs/plugin-react";
import { defaultClientConditions, defaultServerConditions, defineConfig } from "vite";

const source = "@uiuxengine/source";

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
});
