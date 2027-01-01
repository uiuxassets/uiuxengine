import { CodeBlock } from "@uiuxengine/react";
import { useSyncExternalStore } from "react";

export interface CodeProps {
  /** Names the code for assistive technology. */
  label: string;
  code: string;
  /** The same code highlighted, as escaped HTML. */
  html: string;
}

const never = () => () => {};

/** A highlighted code block. Copying needs script, so its button comes with it. */
export function Code({ label, code, html }: CodeProps) {
  const scripted = useSyncExternalStore(
    never,
    () => true,
    () => false,
  );
  return (
    <CodeBlock code={code} accessibleLabel={label} copyable={scripted}>
      {/* biome-ignore lint/security/noDangerouslySetInnerHtml: highlight.js output of escaped code. */}
      <span dangerouslySetInnerHTML={{ __html: html }} />
    </CodeBlock>
  );
}

/**
 * The code and its highlighting, read from the page the build rendered. They aren't in the island's
 * props, so a page holds its code once and the client needs no highlighter.
 */
export function renderedCode(island: Element): Pick<CodeProps, "code" | "html"> {
  const content = island.querySelector("code > span");
  return { code: content?.textContent ?? "", html: content?.innerHTML ?? "" };
}
