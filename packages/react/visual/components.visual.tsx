import "@uiuxengine/react/styles.css";
import { components } from "@uiuxengine/components";
import {
  type ComponentContract,
  isContentItem,
  type PreviewCase,
  previewCases,
  slotItems,
} from "@uiuxengine/core";
import { IconCatalogProvider, reactComponents, Tabs } from "@uiuxengine/react";
import type { ComponentType, ReactNode } from "react";
import { beforeAll, describe, expect, inject, it } from "vitest";
import { commands, page } from "vitest/browser";
import { render } from "vitest-browser-react";

declare module "vitest" {
  export interface ProvidedContext {
    platform: string;
  }
}

declare module "vitest/browser" {
  interface BrowserCommands {
    reduceMotion(): Promise<void>;
  }
}

type AnyProps = Record<string, unknown>;

const byId = new Map(
  reactComponents.map(({ contract, component }) => [
    contract.id,
    { contract: contract as ComponentContract, component: component as ComponentType<AnyProps> },
  ]),
);

/** Items an owner needs around them to be valid, which don't change how they look. */
const owners: Record<string, AnyProps> = {
  option: { role: "listbox", "aria-label": "Options" },
  menuitem: { role: "menu", "aria-label": "Commands" },
  tab: { role: "tablist", "aria-label": "Views" },
};

/**
 * A fixed glyph, so a screenshot shows where an icon goes and doesn't change with UI/UX Icons. It
 * leaves a margin, as a real icon does, so a fill under it, such as a checked Checkbox's, shows.
 */
const glyph = () => (
  <svg viewBox="0 0 16 16" aria-hidden="true">
    <rect x="3" y="3" width="10" height="10" rx="2" fill="currentColor" />
  </svg>
);

/** Content slot items given as data, rendered as the spec renderer would. */
function asElements(contract: ComponentContract, props: AnyProps): AnyProps {
  const result = { ...props };
  for (const [name, def] of Object.entries(contract.slots ?? {})) {
    if (def.kind !== "content" || props[name] === undefined) continue;
    const elements = slotItems(props[name]).map((item, index) => {
      if (!isContentItem(item)) return item;
      const child = byId.get(item.component);
      if (!child) throw new Error(`No component "${item.component}"`);
      const Child = child.component;
      // biome-ignore lint/suspicious/noArrayIndexKey: placeholder items are static
      return <Child key={index} {...asElements(child.contract, item.props ?? {})} />;
    });
    result[name] = def.multiple ? elements : elements[0];
  }
  return result;
}

function Grid({
  cases,
  contractId,
  theme,
  density,
}: {
  cases: readonly PreviewCase[];
  contractId: string;
  theme: "light" | "dark";
  density: "standard" | "compact";
}): ReactNode {
  const entry = byId.get(contractId);
  if (!entry) throw new Error(`No React component for ${contractId}`);
  const { contract, component: Component } = entry;
  return (
    <div
      data-testid="grid"
      data-uiux-theme={theme}
      data-uiux-density={density}
      style={{
        background: "var(--uiux-color-bg-canvas)",
        display: "flex",
        flexWrap: "wrap",
        alignItems: "flex-start",
        gap: 16,
        padding: 16,
        width: 1248,
        pointerEvents: "none",
      }}
    >
      {cases.map((preview, index) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: the case list is static
        <div key={index} {...owners[contract.semantics.role]}>
          {contract.semantics.role === "tabpanel" ? (
            <Tabs value={String(preview.props.value ?? "")}>
              <Component {...asElements(contract, preview.props)} {...preview.forced} />
            </Tabs>
          ) : (
            <Component {...asElements(contract, preview.props)} {...preview.forced} />
          )}
        </div>
      ))}
    </div>
  );
}

const shipped = components.filter(({ contract }) => byId.has(contract.id));

describe.skipIf(inject("platform") !== "linux")("how the Engine's components look", () => {
  beforeAll(() => commands.reduceMotion());

  describe.each(shipped)("$contract.id", ({ contract, design }) => {
    const cases = previewCases(contract, design);
    const matrix = [
      { theme: "light", density: "standard", cases },
      { theme: "dark", density: "standard", cases },
      {
        theme: "light",
        density: "compact",
        cases: cases.filter((preview) => preview.state === "rest"),
      },
    ] as const;

    it.each(matrix)(
      "in the $theme theme at $density density",
      async ({ theme, density, cases }) => {
        await render(
          <IconCatalogProvider resolve={glyph}>
            <Grid cases={cases} contractId={contract.id} theme={theme} density={density} />
          </IconCatalogProvider>,
        );
        await document.fonts.ready;
        await expect
          .element(page.getByTestId("grid"))
          .toMatchScreenshot(`${contract.name}-${theme}-${density}`, {
            screenshotOptions: { animations: "disabled", caret: "hide" },
          });
      },
    );
  });
});
