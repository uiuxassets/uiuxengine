import { buttonContract, dialogContract, dialogDesign } from "@uiuxengine/components";
import { type InferProps, isPartVisible, rootRelationAttributes } from "@uiuxengine/core";
import {
  type ComponentPropsWithRef,
  type ReactNode,
  type SyntheticEvent,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { useControllableState } from "./behavior/controllable.ts";
import { Button } from "./button.tsx";
import { isDev } from "./dev.ts";
import { HeadingLevelProvider } from "./heading.tsx";
import { renderParts } from "./parts.tsx";
import { useComponent } from "./use-component.ts";

const useIsomorphicLayoutEffect = typeof document === "undefined" ? useEffect : useLayoutEffect;

type ContractProps = InferProps<typeof dialogContract>;

export interface DialogProps
  extends Omit<ContractProps, "content" | "actions">,
    Omit<
      ComponentPropsWithRef<"dialog">,
      keyof ContractProps | "open" | "children" | "onCancel" | "onClose"
    > {
  /** Whether the dialog is shown. Passing it makes the dialog controlled. */
  open?: boolean;
  defaultOpen?: boolean;
  /** Called when a person asks to close the dialog, or when the browser closed it. */
  onOpenChange?: (payload: { open: boolean }) => void;
  /**
   * The element to focus when the dialog opens, instead of its first focusable element. React's
   * `autoFocus` doesn't reach content that mounted while the dialog was closed. Called as it opens.
   */
  initialFocus?: () => HTMLElement | null | undefined;
  /**
   * The element to focus when the dialog closes and the element that opened it can't take focus
   * back, such as the button of a row the dialog deleted. Called as the dialog closes.
   */
  returnFocus?: () => HTMLElement | null | undefined;
  /** What the dialog holds. */
  children?: ReactNode;
  /** What the dialog holds, as a spec would render it. `children` take precedence. */
  content?: ReactNode;
  /** The actions, usually `<Button>` elements, in reading order. */
  actions?: ReactNode;
}

/**
 * Focuses `returnFocus` when the platform couldn't return focus to the invoker: focus is still in
 * the closed dialog, or on the page. Otherwise focus leaves the dialog for the page.
 */
function restoreFocus(
  element: HTMLDialogElement,
  invoker: Element | null,
  returnFocus: DialogProps["returnFocus"],
) {
  const active = document.activeElement;
  if (active && active !== document.body && !element.contains(active)) return;
  const target = returnFocus?.();
  if (target?.isConnected) target.focus();
  if (target && document.activeElement === target) return;
  if (element.contains(document.activeElement)) (document.activeElement as HTMLElement).blur();
  if (isDev && invoker && invoker !== document.body) {
    console.warn(
      "[uiuxengine] <Dialog> closed, and the element that opened it can't take focus back, so focus went to the page. Set returnFocus to say where it goes.",
    );
  }
}

/**
 * A modal `<dialog>` (ADR 0034). The browser makes the rest of the page inert, puts the dialog in
 * the top layer, and focuses its first focusable element, or the one `initialFocus` gives. Escape and
 * the close button ask to close it. When the browser closes it anyway, the dialog stays closed
 * until the host changes `open`. Closing returns focus to the element that opened it, or to
 * `returnFocus` when that element can't take it. A forced preview renders in place, not modal.
 */
export function Dialog({
  title,
  description,
  size,
  dismissible,
  closeLabel,
  open: controlledOpen,
  defaultOpen,
  onOpenChange,
  initialFocus,
  returnFocus,
  children,
  content,
  actions,
  className,
  ref,
  ...rest
}: DialogProps) {
  const openState = useControllableState<boolean>({
    name: "Dialog open",
    controlled: controlledOpen,
    defaultValue: defaultOpen,
    fallback: false,
    onChange: (next) => onOpenChange?.({ open: next }),
  });
  const forced = (rest as Record<string, unknown>)["data-uiux-open"] !== undefined;
  const isDismissible = dismissible !== false;

  // A close the dialog didn't make holds it closed until the host changes `open` (ADR 0030).
  const [closedByPlatform, setClosedByPlatform] = useState(false);
  const [wanted, setWanted] = useState(openState.value);
  if (wanted !== openState.value) {
    setWanted(openState.value);
    setClosedByPlatform(false);
  }
  const open = openState.value && !closedByPlatform;

  const dialog = useRef<HTMLDialogElement | null>(null);
  const invoker = useRef<Element | null>(null);
  const latest = useRef({ initialFocus, returnFocus });
  latest.current = { initialFocus, returnFocus };

  useIsomorphicLayoutEffect(() => {
    const element = dialog.current;
    if (forced || !element) return;
    if (open && !element.open) {
      invoker.current = document.activeElement;
      element.showModal();
      latest.current.initialFocus?.()?.focus();
    } else if (!open && element.open) {
      element.close();
    }
  }, [open, forced]);

  // An unmounted dialog closes first, so focus returns as for any other close.
  useIsomorphicLayoutEffect(() => {
    const element = dialog.current;
    if (forced || !element) return;
    return () => {
      if (!element.open) return;
      element.close();
      restoreFocus(element, invoker.current, latest.current.returnFocus);
    };
  }, [forced]);

  const requestClose = () => {
    if (!forced && isDismissible) openState.request(false);
  };
  // A `cancel` that can't be prevented closes the dialog anyway, and `close` reports it.
  const onCancel = (event: SyntheticEvent<HTMLDialogElement>) => {
    if (!event.nativeEvent.cancelable) return;
    event.preventDefault();
    requestClose();
  };
  const onClose = (event: SyntheticEvent<HTMLDialogElement>) => {
    // The event comes later, and the dialog can be open again by then, as when StrictMode remounts it.
    if (event.currentTarget.open) return;
    restoreFocus(event.currentTarget, invoker.current, returnFocus);
    if (!open) return;
    setClosedByPlatform(true);
    openState.request(false);
  };

  const held = children ?? content;
  const { props, rootProps } = useComponent(
    dialogContract,
    dialogDesign,
    {
      title,
      description,
      size,
      dismissible,
      closeLabel,
      // The dialog's own title is an `h2` (ADR 0064).
      content:
        held === undefined ? undefined : (
          <HeadingLevelProvider level={3}>{held}</HeadingLevelProvider>
        ),
      actions,
    },
    className,
  );
  const baseId = useId();
  const partId = (part: string) => `${baseId}${part}`;
  const relations = rootRelationAttributes(dialogContract, {
    id: partId,
    shown: (part) => isPartVisible(dialogDesign, part, { props }),
  });

  const setRef = (element: HTMLDialogElement | null) => {
    dialog.current = element;
    if (typeof ref === "function") ref(element);
    else if (ref) (ref as { current: HTMLDialogElement | null }).current = element;
  };

  return (
    <dialog
      {...rest}
      {...rootProps}
      {...relations}
      ref={setRef}
      open={forced || undefined}
      closedby={isDismissible ? undefined : "none"}
      onCancel={forced ? undefined : onCancel}
      onClose={forced ? undefined : onClose}
    >
      {renderParts(
        dialogDesign,
        { props },
        {
          text: (prop) => (props as Record<string, unknown>)[prop] as ReactNode,
          icon: () => null,
          component: (component, instance, part) =>
            component === buttonContract.id ? <Button {...instance} {...part} /> : null,
        },
        {
          header: { element: "div" },
          title: { element: "h2", props: { id: partId("title") } },
          close: { props: { onPress: requestClose } },
          body: { element: "div" },
          description: { props: { id: partId("description") } },
          content: { element: "div" },
          actions: { element: "div" },
        },
      )}
    </dialog>
  );
}
