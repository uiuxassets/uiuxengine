import "@uiuxengine/react/styles.css";
import type { Issue, SpecNode } from "@uiuxengine/core";
import { IconCatalogProvider } from "@uiuxengine/react";
import { createActionRegistry, SpecRenderer } from "@uiuxengine/react/runtime";
import { describe, expect, it, vi } from "vitest";
import { userEvent } from "vitest/browser";
import { render } from "vitest-browser-react";
import agents from "./generated/agents.json" with { type: "json" };
import { blockComponents } from "./react-blocks.ts";

const icons = (ref: { id: string }) => <svg data-icon={ref.id} aria-hidden="true" />;
const hasIcon = (id: string) => ["inbox", "plus", "chevron-down"].includes(id);

/** The example spec agents get for the Empty State, from the generated agent index. */
const example = agents.definitions.find(({ id }) => id === "engine.empty-state")
  ?.example as SpecNode;

function renderSpec(spec: unknown, onIssues?: (issues: Issue[]) => void) {
  const create = vi.fn();
  const actions = createActionRegistry({ "items.create": { allowAgent: true, handler: create } });
  const screen = render(
    <IconCatalogProvider resolve={icons}>
      <SpecRenderer
        spec={spec}
        actions={actions}
        components={blockComponents}
        hasIcon={hasIcon}
        fallback={(issues) => <p role="alert">{issues.map(({ path }) => path).join(" ")}</p>}
        {...(onIssues ? { onIssues } : {})}
      />
    </IconCatalogProvider>,
  );
  return { screen, create };
}

describe("the Empty State from a spec", () => {
  it("renders the agent index's example, with the block's React and the nested Button", async () => {
    const { screen } = renderSpec(example);
    const view = await screen;
    const root = view.container.querySelector(".uiux-empty-state");
    expect(root).not.toBeNull();
    expect(root?.querySelector('[data-uiux-part="title"]')?.textContent).toBe("No items yet");
    await expect.element(view.getByRole("button", { name: "Create item" })).toBeVisible();
    expect(root?.querySelector('[data-uiux-part="icon"] [data-icon="inbox"]')).not.toBeNull();
  });

  it("names the block by alias and wires the nested Button's events to actions", async () => {
    const spec = {
      component: "empty-state",
      props: { title: "No reports yet" },
      slots: {
        action: {
          component: "button",
          props: { label: "Create report" },
          events: { press: { action: "items.create" } },
        },
      },
    };
    const { screen, create } = renderSpec(spec);
    const view = await screen;
    await userEvent.click(view.getByRole("button", { name: "Create report" }));
    expect(create).toHaveBeenCalledOnce();
  });

  it("renders nothing of a spec with an id no host component has", async () => {
    const onIssues = vi.fn();
    const spec = [example, { component: "acme.chart", props: {} }];
    const view = await renderSpec(spec, onIssues).screen;
    expect(view.container.querySelector(".uiux-empty-state")).toBeNull();
    await expect.element(view.getByRole("alert")).toHaveTextContent("1.component");
    expect(onIssues).toHaveBeenCalledWith([expect.objectContaining({ code: "unknown_component" })]);
  });
});
