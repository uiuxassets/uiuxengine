import { splitterContract, splitterDesign } from "@uiuxengine/components";
import { type InferProps, rootRelationAttributes } from "@uiuxengine/core";
import {
  clampValue,
  snapValue,
  splitterDelta,
  splitterKeyAction,
  stepValue,
} from "@uiuxengine/core/behavior";
import {
  type ComponentPropsWithRef,
  type KeyboardEvent,
  type PointerEvent,
  useEffect,
  useRef,
  useState,
} from "react";
import { useControllableState } from "./behavior/controllable.ts";
import { isDev } from "./dev.ts";
import { renderParts } from "./parts.tsx";
import { useComponent } from "./use-component.ts";

type ContractProps = InferProps<typeof splitterContract>;

export interface SplitterProps
  extends ContractProps,
    Omit<
      ComponentPropsWithRef<"div">,
      keyof ContractProps | "children" | "defaultValue" | "onChange"
    > {
  /** The primary pane's size. Passing it makes the splitter controlled. */
  value?: number;
  /** The size an uncontrolled splitter starts at. */
  defaultValue?: number;
  /** Called when a person moves the separator, by keys or by dragging. */
  onValueChange?: (payload: { value: number }) => void;
  /** The id of the primary pane, which the separator resizes. */
  "aria-controls"?: string;
}

interface Drag {
  pointerId: number;
  x: number;
  y: number;
  /** The value the drag started from, which Escape restores. */
  from: number;
  /** The clamped value the pointer's distance is added to. */
  start: number;
  last: number;
  /** Gives the page back the text selection the drag turned off. */
  release: () => void;
}

/**
 * Turns off text selection on the whole page, which a held mouse button would otherwise start
 * wherever the pointer goes, and returns what restores the root's own values.
 */
function holdSelection(element: Element): () => void {
  const { style } = element.ownerDocument.documentElement;
  const properties = ["user-select", "-webkit-user-select"];
  const previous = properties.map((property) => style.getPropertyValue(property));
  for (const property of properties) style.setProperty(property, "none");
  return () => {
    properties.forEach((property, index) => {
      style.setProperty(property, previous[index] ?? "");
    });
  };
}

function direction(element: Element): "ltr" | "rtl" {
  return getComputedStyle(element).direction === "rtl" ? "rtl" : "ltr";
}

/**
 * A separator between two panes, which resizes the primary one (ADR 0049). It's only the
 * separator: the host lays out the panes and sizes the primary one from the value, and gives a
 * way to resize without dragging. The value is shown clamped to `min` and `max`, and a change is
 * a request; a controlled host accepts it by passing it back.
 */
export function Splitter({
  orientation,
  primary,
  min,
  max,
  step,
  accessibleLabel,
  valueText,
  value: controlledValue,
  defaultValue,
  onValueChange,
  "aria-controls": controls,
  className,
  ref,
  ...rest
}: SplitterProps) {
  const value = useControllableState<number>({
    name: "Splitter value",
    controlled: controlledValue,
    defaultValue,
    fallback: 0,
    onChange: (next) => onValueChange?.({ value: next }),
  });
  const { props, rootProps } = useComponent(
    splitterContract,
    splitterDesign,
    { orientation, primary, min, max, step, accessibleLabel, valueText },
    className,
    { value: value.value },
  );
  const bounds = { min: props.min ?? 0, max: props.max ?? 100, step: props.step ?? 1 };
  const drag = useRef<Drag | null>(null);
  const [dragging, setDragging] = useState(false);

  const unnamed = accessibleLabel === undefined && rest["aria-labelledby"] === undefined;
  useEffect(() => {
    if (isDev && unnamed) {
      console.error(
        "[uiuxengine] <Splitter> has no accessible name. Set accessibleLabel or aria-labelledby, after what it resizes.",
      );
    }
  }, [unnamed]);

  const axes = (element: Element) => ({
    orientation: props.orientation ?? "vertical",
    direction: direction(element),
    primary: props.primary ?? "start",
  });

  const end = () => {
    drag.current?.release();
    drag.current = null;
    setDragging(false);
  };

  useEffect(() => () => drag.current?.release(), []);

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: the role is separator, from the contract
    <div
      {...rest}
      {...rootProps}
      {...rootRelationAttributes(splitterContract, {
        id: () => "",
        host: controls === undefined ? {} : { controls },
      })}
      {...(dragging ? { "data-uiux-pointer": "pressed" } : {})}
      ref={ref}
      tabIndex={rest.tabIndex ?? 0}
      onKeyDown={(event: KeyboardEvent<HTMLDivElement>) => {
        rest.onKeyDown?.(event);
        if (event.defaultPrevented) return;
        if (event.key === "Escape" && drag.current) {
          event.preventDefault();
          event.stopPropagation();
          const { pointerId, from } = drag.current;
          end();
          if (event.currentTarget.hasPointerCapture(pointerId)) {
            event.currentTarget.releasePointerCapture(pointerId);
          }
          value.request(from);
          return;
        }
        const action = splitterKeyAction(axes(event.currentTarget), event);
        if (action.type === "none") return;
        event.preventDefault();
        value.request(
          action.type === "step"
            ? stepValue(value.value, bounds, action.steps)
            : clampValue(action.bound === "min" ? bounds.min : bounds.max, bounds),
        );
      }}
      onPointerDown={(event: PointerEvent<HTMLDivElement>) => {
        rest.onPointerDown?.(event);
        if (event.defaultPrevented || event.button !== 0 || !event.isPrimary) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        const start = clampValue(value.value, bounds);
        drag.current?.release();
        drag.current = {
          pointerId: event.pointerId,
          x: event.clientX,
          y: event.clientY,
          from: value.value,
          start,
          last: start,
          release: holdSelection(event.currentTarget),
        };
        setDragging(true);
      }}
      onPointerMove={(event: PointerEvent<HTMLDivElement>) => {
        rest.onPointerMove?.(event);
        const current = drag.current;
        if (!current || current.pointerId !== event.pointerId) return;
        const delta = splitterDelta(
          axes(event.currentTarget),
          event.clientX - current.x,
          event.clientY - current.y,
        );
        const next = snapValue(current.start + delta, bounds);
        if (next === current.last) return;
        current.last = next;
        value.request(next);
      }}
      onPointerUp={(event: PointerEvent<HTMLDivElement>) => {
        rest.onPointerUp?.(event);
        if (drag.current?.pointerId === event.pointerId) end();
      }}
      onPointerCancel={(event: PointerEvent<HTMLDivElement>) => {
        rest.onPointerCancel?.(event);
        if (drag.current?.pointerId === event.pointerId) end();
      }}
      onLostPointerCapture={(event: PointerEvent<HTMLDivElement>) => {
        rest.onLostPointerCapture?.(event);
        if (drag.current?.pointerId === event.pointerId) end();
      }}
    >
      {renderParts(splitterDesign, { props }, { text: () => null, icon: () => null })}
    </div>
  );
}
