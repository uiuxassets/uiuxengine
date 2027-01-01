import { panelContract, panelDesign } from "@uiuxengine/components";
import type { InferProps } from "@uiuxengine/core";
import {
  Children,
  type ComponentPropsWithRef,
  isValidElement,
  type ReactNode,
  type Ref,
  useEffect,
  useRef,
  useState,
} from "react";
import { renderParts } from "./parts.tsx";
import { useComponent } from "./use-component.ts";

type ContractProps = InferProps<typeof panelContract>;

export interface PanelProps
  extends Omit<ContractProps, "bar" | "content">,
    Omit<ComponentPropsWithRef<"div">, keyof ContractProps | "children"> {
  /** A `<Bar>` that stays over the content while it scrolls. */
  bar?: ReactNode;
  /** The element that scrolls, to read or set where it is. */
  bodyRef?: Ref<HTMLDivElement>;
  /** What it holds. */
  children?: ReactNode;
  /** What it holds, as a renderer gives it. `children` take precedence. */
  content?: ReactNode;
}

const FOCUSABLE =
  "a[href], button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), summary, [tabindex]";

/** Whether an element scrolls with nothing in it to focus, so the keyboard can't reach its end. */
function needsFocus(element: HTMLElement): boolean {
  return (
    element.scrollHeight > element.clientHeight &&
    ![...element.querySelectorAll<HTMLElement>(FOCUSABLE)].some((inside) => inside.tabIndex >= 0)
  );
}

/** One area of an application: a surface with an optional bar over content that scrolls (ADR 0068). */
export function Panel({
  padding,
  bar,
  bodyRef,
  children,
  content,
  className,
  ...rest
}: PanelProps) {
  const body = useRef<HTMLDivElement | null>(null);
  const [focusable, setFocusable] = useState(false);
  useEffect(() => {
    const element = body.current;
    if (!element) return;
    const update = () => setFocusable(needsFocus(element));
    update();
    const resized = new ResizeObserver(update);
    resized.observe(element);
    for (const child of element.children) resized.observe(child);
    const changed = new MutationObserver(update);
    changed.observe(element, { childList: true, subtree: true });
    return () => {
      resized.disconnect();
      changed.disconnect();
    };
  }, []);

  const { props, rootProps } = useComponent(
    panelContract,
    panelDesign,
    { padding, bar: bar ?? undefined, content: Children.toArray(children ?? content) },
    className,
  );
  return (
    <div {...rest} {...rootProps}>
      {renderParts(
        panelDesign,
        { props: props as Record<string, unknown> },
        {
          text: () => null,
          icon: () => null,
          itemKey: (item) =>
            isValidElement(item) && item.key !== null ? String(item.key) : undefined,
        },
        {
          bar: { element: "div" },
          body: {
            element: "div",
            props: {
              tabIndex: focusable ? 0 : undefined,
              ref: (element: HTMLDivElement | null) => {
                body.current = element;
                if (typeof bodyRef === "function") bodyRef(element);
                else if (bodyRef) bodyRef.current = element;
              },
            },
          },
          content: { element: "div" },
        },
      )}
    </div>
  );
}
