import { segmentContract, segmentDesign } from "@uiuxengine/components";
import { type InferProps, partAriaAttributes } from "@uiuxengine/core";
import {
  type ChangeEvent,
  type ComponentPropsWithRef,
  type CSSProperties,
  createContext,
  useContext,
} from "react";
import { renderParts } from "./parts.tsx";
import { useComponent } from "./use-component.ts";

type ContractProps = InferProps<typeof segmentContract>;

/** What a segmented control gives its segments: the shared radio group and its value. */
export interface SegmentGroup {
  name: string;
  value: string | null;
  required: boolean;
  /** The control's `disabled` prop, which disables every radio. */
  disabled: boolean;
  /** Whether a disabled fieldset disables the radios natively. */
  inDisabledFieldset: boolean;
  request: (value: string) => void;
}

export const SegmentGroupContext = createContext<SegmentGroup | null>(null);

export interface SegmentProps
  extends ContractProps,
    Omit<
      ComponentPropsWithRef<"input">,
      keyof ContractProps | "type" | "name" | "checked" | "defaultChecked" | "onChange" | "children"
    > {
  /** Goes on the root `<label>`, as data attributes do. Others go on the `<input>`. */
  className?: string;
  style?: CSSProperties;
}

/**
 * One choice in a `SegmentedControl`, a native `<input type="radio">` covering the segment the
 * design draws (ADR 0048). It must be a direct child of the control, which decides whether it is
 * checked; that isn't a prop.
 */
export function Segment({ value, label, disabled, className, style, ...rest }: SegmentProps) {
  const group = useContext(SegmentGroupContext);
  const checked = group !== null && group.value === value;
  const disabledAttribute = disabled === true || group?.disabled === true;
  const isDisabled = disabledAttribute || group?.inDisabledFieldset === true;
  const { props, rootProps } = useComponent(
    segmentContract,
    segmentDesign,
    { value, label, disabled: isDisabled },
    className,
    { checked },
  );
  const data = Object.fromEntries(Object.entries(rest).filter(([key]) => key.startsWith("data-")));
  const attributes = Object.fromEntries(
    Object.entries(rest).filter(([key]) => !key.startsWith("data-")),
  );
  return (
    <label {...rootProps} {...data} style={style}>
      {renderParts(segmentDesign, { props }, { text: () => props.label, icon: () => null })}
      <input
        {...attributes}
        {...partAriaAttributes(segmentContract, "input", {
          props,
          state: { checked },
          id: () => "",
        })}
        data-uiux-part="input"
        type="radio"
        name={group?.name}
        value={value}
        required={group?.required}
        disabled={disabledAttribute}
        checked={checked}
        onChange={(event: ChangeEvent<HTMLInputElement>) => {
          if (event.target.checked) group?.request(value);
        }}
      />
    </label>
  );
}
