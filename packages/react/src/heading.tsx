import { headingContract, headingDesign } from "@uiuxengine/components";
import type { InferProps } from "@uiuxengine/core";
import { type ComponentPropsWithRef, createContext, type ReactNode, useContext } from "react";
import { renderParts } from "./parts.tsx";
import { useComponent } from "./use-component.ts";

/** The level of a `title`: `h2`, since a page has its own `h1` (ADR 0064). */
const TitleLevel = createContext(2);

const BELOW_TITLE = { title: 0, section: 1, group: 2 } as const;

export interface HeadingLevelProviderProps {
  /** The heading level a `title` has inside. `section` and `group` are the two below it. */
  level: 1 | 2 | 3 | 4 | 5 | 6;
  children?: ReactNode;
}

/** Says where in the page's outline the headings inside it start. */
export function HeadingLevelProvider({ level, children }: HeadingLevelProviderProps) {
  return <TitleLevel value={level}>{children}</TitleLevel>;
}

type ContractProps = InferProps<typeof headingContract>;

export interface HeadingProps
  extends ContractProps,
    Omit<ComponentPropsWithRef<"h2">, keyof ContractProps | "children"> {}

/** Names a screen or a part of it. The nearest `HeadingLevelProvider` decides its element. */
export function Heading({ text, level, className, ...rest }: HeadingProps) {
  const { props, rootProps } = useComponent(
    headingContract,
    headingDesign,
    { text, level },
    className,
  );
  const start = useContext(TitleLevel);
  const Element = `h${Math.min(start + BELOW_TITLE[props.level ?? "section"], 6)}` as "h2";
  return (
    <Element {...rest} {...rootProps}>
      {renderParts(headingDesign, { props }, { text: () => text, icon: () => null })}
    </Element>
  );
}
