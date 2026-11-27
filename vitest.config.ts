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
          include: [
            "packages/*/src/**/*.test.ts",
            "apps/figma-plugin/src/**/*.test.ts",
            "scripts/**/*.test.ts",
          ],
        },
      },
      "packages/*/vitest.config.ts",
    ],
  },
});
