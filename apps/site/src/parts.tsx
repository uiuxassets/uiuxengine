import type { ReactNode } from "react";
import { codeBlockHtml } from "./markdown.ts";

/** A highlighted code block with a copy button. */
export function CodeBlock({ code, language }: { code: string; language?: string }) {
  return (
    <div
      className="code-block"
      // biome-ignore lint/security/noDangerouslySetInnerHtml: highlight.js output of escaped code.
      dangerouslySetInnerHTML={{ __html: codeBlockHtml(code, language) }}
    />
  );
}

/** Guide or changelog HTML rendered from the repository's Markdown. */
export function Prose({ html }: { html: string }) {
  return (
    <div
      className="prose"
      // biome-ignore lint/security/noDangerouslySetInnerHtml: Markdown rendered with raw HTML off.
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}

export function Section({
  title,
  id,
  children,
}: {
  title: string;
  id?: string;
  children: ReactNode;
}) {
  return (
    <section className="section" aria-labelledby={id}>
      <h2 id={id}>{title}</h2>
      {children}
    </section>
  );
}
