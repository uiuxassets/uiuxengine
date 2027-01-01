import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup, renderToString } from "react-dom/server";
import { type IslandName, type IslandProps, IslandRoot, islands } from "./islands/index.tsx";

let count = 0;

/** Islands number from zero on every page, so their ids are stable. */
export function resetIslands(): void {
  count = 0;
}

/**
 * Renders an island to the HTML the client hydrates. Each island has its own id prefix, so ids
 * from `useId` don't collide between islands on a page.
 */
function render<N extends IslandName>(name: N, props: IslandProps<N>, sent: object = props) {
  const prefix = `${name}${count++}-`;
  const component = islands[name] as React.FC<object>;
  const html = renderToString(
    <IslandRoot>{createElement(component, props as object)}</IslandRoot>,
    {
      identifierPrefix: prefix,
    },
  );
  return { prefix, html, json: JSON.stringify(sent ?? {}) };
}

/**
 * An island in a page. `content` are the parts of the page that stand inside it, such as the text
 * around a workbench's stage: the island places their HTML, and never renders them in the browser.
 */
export function Island<N extends IslandName>(props: {
  name: N;
  props: Omit<IslandProps<N>, "content">;
  className?: string;
  content?: Record<string, ReactNode>;
}) {
  const content = Object.fromEntries(
    Object.entries(props.content ?? {}).map(([name, part]) => [name, renderToStaticMarkup(part)]),
  );
  const { prefix, html, json } = render(
    props.name,
    { ...props.props, ...(props.content ? { content } : {}) } as IslandProps<N>,
    props.props,
  );
  return (
    <div
      className={props.className}
      data-island={props.name}
      data-prefix={prefix}
      data-props={json}
      // biome-ignore lint/security/noDangerouslySetInnerHtml: React's own server output.
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}

/**
 * The same island as an HTML string, for Markdown output. `sent` are the props the page carries, when
 * the client reads the others from the HTML.
 */
export function islandHtml<N extends IslandName>(
  name: N,
  props: IslandProps<N>,
  sent?: Partial<IslandProps<N>>,
): string {
  const { prefix, html, json } = render(name, props, sent);
  const attribute = json.replace(/&/g, "&amp;").replace(/"/g, "&quot;");
  return `<div data-island="${name}" data-prefix="${prefix}" data-props="${attribute}">${html}</div>`;
}
