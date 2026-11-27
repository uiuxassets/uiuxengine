import { mkdir, readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { type BuildOptions, build, context, type Plugin } from "esbuild";

export const pluginRoot = fileURLToPath(new URL("..", import.meta.url));
const outdir = `${pluginRoot}build`;

const shared: BuildOptions = {
  bundle: true,
  target: "es2017",
  conditions: ["@uiuxengine/source"],
  logLevel: "warning",
  legalComments: "none",
};

/** Inlines the UI bundle into ui.html, since Figma loads the UI as a single HTML string. */
const inlineUi: Plugin = {
  name: "inline-ui",
  setup(builder) {
    builder.onEnd(async (result) => {
      const script = result.outputFiles?.find((file) => file.path.endsWith(".js"))?.text;
      if (!script) return;
      const template = await readFile(`${pluginRoot}src/ui.html`, "utf8");
      const html = template.replace("/*__UI_SCRIPT__*/", () =>
        script.replaceAll("</script", "<\\/script"),
      );
      await writeFile(`${outdir}/ui.html`, html);
    });
  },
};

const codeOptions: BuildOptions = {
  ...shared,
  entryPoints: [`${pluginRoot}src/code.ts`],
  outfile: `${outdir}/code.js`,
  format: "iife",
};

const uiOptions: BuildOptions = {
  ...shared,
  entryPoints: [`${pluginRoot}src/ui.ts`],
  outfile: `${outdir}/ui.js`,
  format: "iife",
  write: false,
  plugins: [inlineUi],
};

export async function buildPlugin(): Promise<void> {
  await mkdir(outdir, { recursive: true });
  await Promise.all([build(codeOptions), build(uiOptions)]);
}

export async function watchPlugin(onRebuild: () => void): Promise<void> {
  await mkdir(outdir, { recursive: true });
  const notify: Plugin = { name: "notify", setup: (b) => b.onEnd(() => onRebuild()) };
  const code = await context({ ...codeOptions, plugins: [notify] });
  const ui = await context({ ...uiOptions, plugins: [inlineUi, notify] });
  await Promise.all([code.watch(), ui.watch()]);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  await buildPlugin();
  console.log("Built apps/figma-plugin/build/code.js and ui.html");
}
