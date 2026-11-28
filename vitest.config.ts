import { defaultClientConditions, defaultServerConditions } from "vite";
import { defineConfig } from "vitest/config";

const source = "@uiuxengine/source";

export default defineConfig({
  test: {
    projects: [
      {
        resolve: { conditions: [source, ...defaultClientConditions] },
        ssr: { resolve: { conditions: [source, ...defaultServerConditions] } },
        test: {
          name: "node",
          environment: "node",
          // @uiuxicons/react uses extensionless ESM imports, which only bundlers resolve.
          server: { deps: { inline: ["@uiuxicons/react"] } },
          include: [
            "packages/*/src/**/*.test.ts",
            "apps/figma-plugin/src/**/*.test.ts",
            "apps/site/*.test.ts",
            "scripts/**/*.test.ts",
            "registry/**/*.test.ts",
          ],
        },
      },
      "packages/*/vitest.config.ts",
      "registry/vitest.config.ts",
    ],
  },
});
