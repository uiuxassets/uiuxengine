import { renderMarkdown } from "../markdown.ts";
import { Prose } from "../parts.tsx";
import { href, type Page, type SiteData } from "../site.ts";

/** The guides, in reading order, by their file in `content/docs/`. */
export const GUIDES = [
  { name: "introduction", path: "/docs/" },
  { name: "installation", path: "/docs/installation/" },
  { name: "theming", path: "/docs/theming/" },
  { name: "icons", path: "/docs/icons/" },
  { name: "blocks", path: "/docs/blocks/" },
  { name: "registry", path: "/docs/registry/" },
  { name: "figma", path: "/docs/figma/" },
  { name: "agents", path: "/docs/agents/" },
  { name: "own-components", path: "/docs/own-components/" },
  { name: "licensing", path: "/docs/licensing/" },
] as const;

export function guidePages(data: SiteData): Page[] {
  const guides = GUIDES.map((guide) => {
    const source = data.content[`docs/${guide.name}`];
    if (source === undefined) throw new Error(`content/docs/${guide.name}.md is missing.`);
    return { ...guide, ...renderMarkdown(source, guide.path) };
  });
  return guides.map((guide, index) => {
    const previous = guides[index - 1];
    const next = guides[index + 1];
    return {
      path: guide.path,
      title: guide.title,
      description: guide.description,
      body: (
        <div className="docs">
          <nav className="docs-nav" aria-label="Guides">
            <ul>
              {guides.map((other) => (
                <li key={other.path}>
                  <a
                    href={href(guide.path, other.path)}
                    aria-current={other.path === guide.path ? "page" : undefined}
                  >
                    {other.title}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
          <article className="docs-article">
            <h1>{guide.title}</h1>
            <Prose html={guide.html} />
            <nav className="pager" aria-label="Previous and next guide">
              {previous ? (
                <a href={href(guide.path, previous.path)} rel="prev">
                  ← {previous.title}
                </a>
              ) : (
                <span />
              )}
              {next ? (
                <a href={href(guide.path, next.path)} rel="next">
                  {next.title} →
                </a>
              ) : null}
            </nav>
          </article>
        </div>
      ),
    };
  });
}
