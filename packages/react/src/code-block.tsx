import { buttonContract, codeBlockContract, codeBlockDesign } from "@uiuxengine/components";
import { type InferProps, partAriaAttributes } from "@uiuxengine/core";
import { type ComponentPropsWithRef, type ReactNode, useEffect, useRef, useState } from "react";
import { Button } from "./button.tsx";
import { renderParts } from "./parts.tsx";
import { useComponent } from "./use-component.ts";

type ContractProps = InferProps<typeof codeBlockContract>;

export interface CodeBlockProps
  extends ContractProps,
    Omit<ComponentPropsWithRef<"div">, keyof ContractProps | "children"> {
  /** The same code with highlighting. `code` is still what is copied. */
  children?: ReactNode;
}

/** How long the block says what copying did. */
const STATUS_MS = 2000;

/**
 * Code with its line breaks and a button that copies it (ADR 0061). Long lines scroll, so the code
 * takes focus for the keyboard. It has no highlighter: a host passes highlighted `children`.
 */
export function CodeBlock({
  code,
  accessibleLabel,
  copyable,
  copyLabel,
  copiedText,
  failedText,
  children,
  className,
  ...rest
}: CodeBlockProps) {
  const { props, rootProps } = useComponent(
    codeBlockContract,
    codeBlockDesign,
    { code, accessibleLabel, copyable, copyLabel, copiedText, failedText },
    className,
  );
  const [result, setResult] = useState<"copied" | "failed" | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const copy = async () => {
    let next: "copied" | "failed" = "copied";
    try {
      await navigator.clipboard.writeText(code);
    } catch {
      next = "failed";
    }
    clearTimeout(timer.current);
    setResult(next);
    timer.current = setTimeout(() => setResult(null), STATUS_MS);
  };

  return (
    <div {...rest} {...rootProps}>
      {renderParts(
        codeBlockDesign,
        { props },
        {
          text: () => children ?? code,
          icon: () => null,
          component: (component, instance, part) =>
            component === buttonContract.id ? <Button {...instance} {...part} /> : null,
        },
        {
          scroll: {
            element: "pre",
            props: {
              ...partAriaAttributes(codeBlockContract, "scroll", { props, id: () => "" }),
              tabIndex: 0,
            },
          },
          code: { element: "code" },
          copy: { props: { onPress: copy } },
        },
      )}
      {props.copyable ? (
        <span role="status">
          {result === "copied" ? props.copiedText : result === "failed" ? props.failedText : null}
        </span>
      ) : null}
    </div>
  );
}
