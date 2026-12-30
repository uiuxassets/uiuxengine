import { REPOSITORY_URL } from "../config.ts";
import { renderMarkdown } from "../markdown.ts";
import { Prose } from "../parts.tsx";
import { href, type Page, type SiteData } from "../site.ts";

function markdownPage(data: SiteData, name: string, path: string, files?: string): Page {
  const source = data.content[name];
  if (source === undefined) throw new Error(`${name} is missing.`);
  const { title, description, html, headings } = renderMarkdown(source, path, files);
  return {
    path,
    title,
    description,
    outline: path.startsWith("/legal/") ? headings : [],
    body: (
      <article className="page">
        <h1>{title}</h1>
        <Prose html={html} />
      </article>
    ),
  };
}

export function changelogPage(data: SiteData): Page {
  return markdownPage(data, "changelog", "/changelog/", `${REPOSITORY_URL}/blob/main/`);
}

export function proPage(data: SiteData): Page {
  return markdownPage(data, "pro", "/pro/");
}

/** The legal texts, in the hub's order, by their file in `content/legal/`. */
export const LEGAL = [
  { name: "index", path: "/legal/" },
  { name: "notice", path: "/legal/notice/" },
  { name: "privacy", path: "/legal/privacy/" },
] as const;

export function legalPages(data: SiteData): Page[] {
  return LEGAL.map(({ name, path }) => markdownPage(data, `legal/${name}`, path));
}

export function notFoundPage(): Page {
  const link = (to: string) => href("/", to);
  return {
    path: "/404.html",
    title: "Page not found",
    description: "There is no page at this address.",
    hidden: true,
    body: (
      <article className="page">
        <h1>Page not found</h1>
        <p>There is no page at this address. It may have moved while the Engine is in preview.</p>
        <ul>
          <li>
            <a href={link("/")}>Home</a>
          </li>
          <li>
            <a href={link("/docs/")}>Docs</a>
          </li>
          <li>
            <a href={link("/components/")}>Components</a>
          </li>
        </ul>
      </article>
    ),
  };
}
