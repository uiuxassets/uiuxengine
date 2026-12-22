import { REPOSITORY_URL } from "../config.ts";
import { renderMarkdown } from "../markdown.ts";
import { Prose } from "../parts.tsx";
import { href, type Page, type SiteData } from "../site.ts";

function markdownPage(data: SiteData, name: string, path: string, files?: string): Page {
  const source = data.content[name];
  if (source === undefined) throw new Error(`${name} is missing.`);
  const { title, description, html } = renderMarkdown(source, path, files);
  return {
    path,
    title,
    description,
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

export function privacyPage(data: SiteData): Page {
  return markdownPage(data, "privacy", "/privacy/");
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
