import { checkboxContract, checkboxDesign } from "@uiuxengine/components";
import { type InferProps, partAriaAttributes } from "@uiuxengine/core";
import {
  type ChangeEvent,
  type ComponentPropsWithRef,
  type CSSProperties,
  type Ref,
  useEffect,
  useId,
  useRef,
} from "react";
import { useControllableState } from "./behavior/controllable.ts";
import { useFieldControl, withField } from "./behavior/field.ts";
import { useInDisabledFieldset } from "./behavior/fieldset.ts";
import { isDev } from "./dev.ts";
import { useIconRenderer } from "./icons.tsx";
import { renderParts } from "./parts.tsx";
import { useComponent } from "./use-component.ts";

type ContractProps = InferProps<typeof checkboxContract>;

export interface CheckboxProps
  extends ContractProps,
    Omit<
      ComponentPropsWithRef<"input">,
      keyof ContractProps | "type" | "checked" | "defaultChecked" | "onChange" | "children"
    > {
  /** Whether it's checked. Passing it makes the checkbox controlled. */
  checked?: boolean;
  /** Whether an uncontrolled checkbox starts checked, and returns to it on a form reset. */
  defaultChecked?: boolean;
  /** Called when a person checks or unchecks it, and when a form resets it. */
  onCheckedChange?: (payload: { checked: boolean }) => void;
  /** Goes on the root `<label>`, as data attributes do. Others go on the `<input>`. */
  className?: string;
  style?: CSSProperties;
}

/**
 * One choice, on or off, in a native `<input type="checkbox">` that covers the box the design
 * draws (ADR 0047). The root is a `<label>`, so a press on the label text toggles it. A change is
 * a request; a controlled host accepts it by passing it back.
 */
export function Checkbox({
  label,
  accessibleLabel,
  name,
  value,
  required,
  disabled,
  invalid: ownInvalid,
  checked: controlledChecked,
  defaultChecked,
  onCheckedChange,
  id: ownId,
  "aria-labelledby": ownLabelledBy,
  "aria-describedby": ownDescribedBy,
  className,
  style,
  ref,
  ...rest
}: CheckboxProps) {
  const field = useFieldControl();
  const labelId = `${useId()}label`;
  const hasLabel = typeof label === "string" && label.trim() !== "";
  // In a Field, the Field's label names the box and its own label describes it.
  const describesItself = hasLabel && field !== null && ownLabelledBy === undefined;
  const { id, labelledBy, describedBy, invalid } = withField(field, {
    id: ownId,
    labelledBy: ownLabelledBy,
    describedBy: [describesItself ? labelId : undefined, ownDescribedBy].filter(Boolean).join(" "),
    invalid: ownInvalid,
  });
  const renderIcon = useIconRenderer();
  const checked = useControllableState<boolean>({
    name: "Checkbox checked",
    controlled: controlledChecked,
    defaultValue: defaultChecked,
    fallback: false,
    onChange: (next) => onCheckedChange?.({ checked: next }),
  });
  const input = useRef<HTMLInputElement | null>(null);
  const inDisabledFieldset = useInDisabledFieldset(input, disabled === true);
  const shown = useRef(checked.value);
  shown.current = checked.value;

  const { request, initial } = checked;
  useEffect(() => {
    const form = input.current?.form;
    if (!form) return;
    const onReset = () => {
      request(initial);
      // The form resets the box after this event, so it shows what the host kept.
      setTimeout(() => {
        if (input.current) input.current.checked = shown.current;
      });
    };
    form.addEventListener("reset", onReset);
    return () => form.removeEventListener("reset", onReset);
  }, [request, initial]);

  const unnamed = !hasLabel && accessibleLabel === undefined && labelledBy === undefined;
  useEffect(() => {
    if (!isDev || !unnamed) return;
    const labels = [...(input.current?.labels ?? [])];
    if (labels.some((element) => !element.contains(input.current))) return;
    console.error(
      "[uiuxengine] <Checkbox> has no accessible name. Set label or accessibleLabel, put it in a <Field>, or point a <label> at its id.",
    );
  }, [unnamed]);

  const { props, rootProps } = useComponent(
    checkboxContract,
    checkboxDesign,
    {
      label,
      accessibleLabel,
      name,
      value,
      required,
      disabled: disabled === true || inDisabledFieldset,
      invalid,
    },
    className,
    { checked: checked.value },
  );

  const data = Object.fromEntries(Object.entries(rest).filter(([key]) => key.startsWith("data-")));
  const attributes = Object.fromEntries(
    Object.entries(rest).filter(([key]) => !key.startsWith("data-")),
  );

  const setRef = (element: HTMLInputElement | null) => {
    input.current = element;
    if (typeof ref === "function") ref(element);
    else if (ref) (ref as { current: HTMLInputElement | null }).current = element;
  };

  return (
    // biome-ignore lint/a11y/noLabelWithoutControl: the box's binding renders the input inside it
    <label {...rootProps} {...data} style={style}>
      {renderParts(
        checkboxDesign,
        { props },
        {
          text: () => label,
          icon: (node) => ("icon" in node.source ? renderIcon(node.source.icon) : null),
        },
        {
          box: {
            after: (
              <input
                {...attributes}
                {...partAriaAttributes(checkboxContract, "input", {
                  props,
                  state: { checked: checked.value },
                  id: () => "",
                })}
                ref={setRef as Ref<HTMLInputElement>}
                data-uiux-part="input"
                type="checkbox"
                id={id}
                name={name}
                value={props.value}
                required={required}
                disabled={disabled === true}
                checked={checked.value}
                aria-labelledby={labelledBy}
                aria-describedby={describedBy}
                onChange={(event: ChangeEvent<HTMLInputElement>) =>
                  checked.request(event.target.checked)
                }
              />
            ),
          },
          label: { props: { id: labelId } },
        },
      )}
    </label>
  );
}
