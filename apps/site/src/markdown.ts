import hljs from "highlight.js/lib/core";
import bash from "highlight.js/lib/languages/bash";
import css from "highlight.js/lib/languages/css";
import json from "highlight.js/lib/languages/json";
import typescript from "highlight.js/lib/languages/typescript";
import xml from "highlight.js/lib/languages/xml";
import MarkdownIt from "markdown-it";
import { islandHtml } from "./island.tsx";
import { type Heading, href } from "./site.ts";

hljs.registerLanguage("bash", bash);
hljs.registerLanguage("css", css);
hljs.registerLanguage("json", json);
hljs.registerLanguage("typescript", typescript);
hljs.registerLanguage("html", xml);
hljs.registerAliases(["sh", "shell"], { languageName: "bash" });
hljs.registerAliases(["ts", "tsx", "js", "jsx"], { languageName: "typescript" });

/** Guides are trusted repository files, but they still can't carry raw HTML. */
const markdown = new MarkdownIt({ html: false, linkify: false, typographer: false });

function escapeHtml(text: string): string {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

export function slug(text: string): string {
  return text
    .toLowerCase()
    .replace(/[`*_]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

/** A code block with highlighting and a copy button, the same in guides and generated pages. */
export function codeBlockHtml(code: string, language = ""): string {
  const text = code.replace(/\n+$/, "");
  const highlighted = hljs.getLanguage(language)
    ? hljs.highlight(text, { language, ignoreIllegals: true }).value
    : escapeHtml(text);
  const label = language ? ` data-language="${escapeHtml(language)}"` : "";
  return `<div class="code"${label}><pre tabindex="0"><code class="hljs">${highlighted}</code></pre>${islandHtml("copy", {})}</div>`;
}

markdown.renderer.rules.fence = (tokens, index) => {
  const token = tokens[index];
  return token ? codeBlockHtml(token.content, token.info.trim().split(/\s+/)[0]) : "";
};

markdown.renderer.rules.heading_open = (tokens, index, options, _env, self) => {
  const token = tokens[index];
  const inline = tokens[index + 1];
  if (token && inline && token.tag !== "h1") token.attrSet("id", slug(inline.content));
  return self.renderToken(tokens, index, options);
};

type Env = { from: string; files: string | undefined };

markdown.renderer.rules.link_open = (tokens, index, options, env, self) => {
  const page = env as Env;
  const token = tokens[index];
  const target = String(token?.attrGet("href") ?? "");
  if (token && target) {
    if (/^\/(?!\/)/.test(target)) token.attrSet("href", href(page.from, target));
    else if (page.files && !/^([a-z][a-z0-9+.-]*:|#)/i.test(target)) {
      token.attrSet("href", new URL(target, page.files).href);
    }
  }
  return self.renderToken(tokens, index, options);
};

const renderImage = markdown.renderer.rules.image;
markdown.renderer.rules.image = (tokens, index, options, env, self) => {
  const page = env as Env;
  const token = tokens[index];
  const source = String(token?.attrGet("src") ?? "");
  if (token && source && /^\/(?!\/)/.test(source)) token.attrSet("src", href(page.from, source));
  token?.attrSet("loading", "lazy");
  return renderImage ? renderImage(tokens, index, options, env, self) : "";
};

markdown.renderer.rules.table_open = () => '<div class="table-scroll"><table>';
markdown.renderer.rules.table_close = () => "</table></div>";

export interface RenderedMarkdown {
  /** The first heading. */
  title: string;
  /** The first paragraph, as plain text. */
  description: string;
  /** Everything after the first heading. */
  html: string;
  /** The second-level headings, for the page's outline. */
  headings: Heading[];
}

/**
 * Renders a page's Markdown. Links to site paths, such as `/docs/`, become relative to `from`, and
 * other relative links resolve against `files`, for Markdown written for the repository.
 */
export function renderMarkdown(source: string, from: string, files?: string): RenderedMarkdown {
  const env: Env = { from, files };
  const tokens = markdown.parse(source, env);
  const headingIndex = tokens.findIndex((token) => token.type === "heading_open");
  const title = tokens[headingIndex + 1]?.content ?? "";
  const paragraph = tokens.findIndex((token) => token.type === "paragraph_open");
  const description = (tokens[paragraph + 1]?.content ?? "")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/[`*_]/g, "");
  const body = headingIndex === -1 ? tokens : tokens.slice(headingIndex + 3);
  const headings = body.flatMap((token, index) => {
    const content = body[index + 1]?.content ?? "";
    return token.type === "heading_open" && token.tag === "h2"
      ? [{ id: slug(content), title: content.replace(/[`*_]/g, "") }]
      : [];
  });
  return {
    title,
    description,
    html: markdown.renderer.render(body, markdown.options, env),
    headings,
  };
}
