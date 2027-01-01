import { memo } from "react";

/** The parts of a page that stand inside an island, as HTML the build rendered. */
export type PageContent = Readonly<Record<"intro" | "reference", string>>;

/** One of those parts. It has islands of its own, so React never touches what is in it again. */
export const PagePart = memo(function PagePart({
  name,
  html,
}: {
  name: keyof PageContent;
  html: string;
}) {
  return (
    <div
      className={name}
      data-content={name}
      // biome-ignore lint/security/noDangerouslySetInnerHtml: the page's own HTML, from the build.
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
});

/**
 * The parts, read from the page the build rendered before the islands in them start, as a code
 * block's code is. They aren't in the island's props, so a page holds them once.
 */
export function renderedContent(island: Element): PageContent {
  const read = (name: keyof PageContent) =>
    island.querySelector(`[data-content="${name}"]`)?.innerHTML ?? "";
  return { intro: read("intro"), reference: read("reference") };
}
