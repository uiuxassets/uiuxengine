import { inputContract, inputDesign } from "@uiuxengine/components";
import { type InferProps, partAriaAttributes } from "@uiuxengine/core";
import {
  type ChangeEvent,
  type ComponentPropsWithRef,
  type CSSProperties,
  type MouseEvent,
  type Ref,
  useEffect,
  useRef,
  useState,
} from "react";
import { useControllableState } from "./behavior/controllable.ts";
import { useFieldControl, withField } from "./behavior/field.ts";
import { useInDisabledFieldset } from "./behavior/fieldset.ts";
import { isDev } from "./dev.ts";
import { type IconSource, toIconRef, useIconRenderer } from "./icons.tsx";
import { renderParts } from "./parts.tsx";
import { useComponent } from "./use-component.ts";

type ContractProps = InferProps<typeof inputContract>;

export interface InputProps
  extends Omit<ContractProps, "leadingIcon">,
    Omit<
      ComponentPropsWithRef<"input">,
      keyof ContractProps | "value" | "defaultValue" | "onChange" | "size" | "children"
    > {
  leadingIcon?: IconSource;
  /** The text. Passing it makes the input controlled; `null` shows an empty field. */
  value?: string | null;
  /** The text an uncontrolled input starts with, and returns to on a form reset. */
  defaultValue?: string | null;
  /** Called for each edit, once for a whole composition, and when a form resets the input. */
  onValueChange?: (payload: { value: string }) => void;
  /** Called when a person leaves the field after an edit, or presses Enter. */
  onValueCommit?: (payload: { value: string }) => void;
  /** Goes on the root, which draws the field, as data attributes do. Others go on the `<input>`. */
  className?: string;
  style?: CSSProperties;
}

/**
 * A single line of text in a native `<input>` (ADR 0033). An edit is a request to change the
 * value. While a person composes text with an input method, the input keeps their draft and
 * reports once, at the end, so neither the host's value nor its writes interrupt the composition.
 */
export function Input({
  type,
  accessibleLabel,
  placeholder,
  name,
  autocomplete,
  required,
  minLength,
  maxLength,
  readOnly,
  disabled,
  invalid: ownInvalid,
  leadingIcon,
  value: controlledValue,
  defaultValue,
  onValueChange,
  onValueCommit,
  id: ownId,
  "aria-labelledby": ownLabelledBy,
  "aria-describedby": ownDescribedBy,
  className,
  style,
  ref,
  ...rest
}: InputProps) {
  const { id, labelledBy, describedBy, invalid } = withField(useFieldControl(), {
    id: ownId,
    labelledBy: ownLabelledBy,
    describedBy: ownDescribedBy,
    invalid: ownInvalid,
  });
  const renderIcon = useIconRenderer();
  const value = useControllableState<string | null>({
    name: "Input value",
    controlled: controlledValue,
    defaultValue,
    fallback: "",
    onChange: (next) => onValueChange?.({ value: next ?? "" }),
  });
  const input = useRef<HTMLInputElement | null>(null);
  const inDisabledFieldset = useInDisabledFieldset(input, disabled === true);

  // The person's text while they compose, shown instead of the value until the composition ends.
  const [draft, setDraft] = useState<string | null>(null);
  // The text a composition ended with, so an engine's last input event doesn't report it again.
  const composed = useRef<string | null>(null);
  const shown = draft ?? value.value ?? "";

  const onChange = (event: ChangeEvent<HTMLInputElement>) => {
    const text = event.target.value;
    if (draft !== null || (event.nativeEvent as InputEvent).isComposing) {
      setDraft(text);
      return;
    }
    if (composed.current === text) {
      composed.current = null;
      return;
    }
    composed.current = null;
    value.request(text);
  };

  const { request: requestValue, initial: initialValue } = value;
  useEffect(() => {
    const element = input.current;
    const form = element?.form;
    if (!element) return;
    const onCommit = () => onValueCommit?.({ value: element.value });
    const onReset = () => requestValue(initialValue);
    element.addEventListener("change", onCommit);
    form?.addEventListener("reset", onReset);
    return () => {
      element.removeEventListener("change", onCommit);
      form?.removeEventListener("reset", onReset);
    };
  }, [onValueCommit, requestValue, initialValue]);

  const unnamed = accessibleLabel === undefined && labelledBy === undefined;
  useEffect(() => {
    if (!isDev || !unnamed || (input.current?.labels?.length ?? 0) > 0) return;
    console.error(
      "[uiuxengine] <Input> has no accessible name. Put it in a <Field>, or set accessibleLabel, aria-labelledby, or a <label> whose htmlFor is the input's id.",
    );
  }, [unnamed]);

  const { props, rootProps } = useComponent(
    inputContract,
    inputDesign,
    {
      type,
      accessibleLabel,
      placeholder,
      name,
      autocomplete,
      required,
      minLength,
      maxLength,
      readOnly,
      disabled: disabled === true || inDisabledFieldset,
      invalid,
      leadingIcon: leadingIcon === undefined ? undefined : toIconRef(leadingIcon),
    },
    className,
  );

  // A press on the box around the text focuses the text.
  const onMouseDown = (event: MouseEvent<HTMLDivElement>) => {
    if (event.target === input.current || disabled) return;
    event.preventDefault();
    input.current?.focus();
  };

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
    // biome-ignore lint/a11y/noStaticElementInteractions: the press only moves focus to the input, which takes the keys
    <div {...rootProps} {...data} style={style} onMouseDown={onMouseDown}>
      {renderParts(
        inputDesign,
        { props },
        {
          text: () => null,
          icon: (node) =>
            "slot" in node.source ? renderIcon(leadingIcon) : renderIcon(node.source.icon),
        },
        {
          input: {
            element: "input",
            props: {
              ...attributes,
              ...partAriaAttributes(inputContract, "input", { props, id: () => "" }),
              ref: setRef as Ref<HTMLInputElement>,
              id,
              type: props.type,
              name,
              placeholder,
              autoComplete: autocomplete,
              required,
              minLength,
              maxLength,
              readOnly,
              disabled: disabled === true,
              value: shown,
              "aria-labelledby": labelledBy,
              "aria-describedby": describedBy,
              onChange,
              onCompositionStart: (event: { currentTarget: HTMLInputElement }) => {
                setDraft(event.currentTarget.value);
              },
              onCompositionEnd: (event: { currentTarget: HTMLInputElement }) => {
                const text = event.currentTarget.value;
                setDraft(null);
                composed.current = text;
                value.request(text);
              },
            },
          },
        },
      )}
    </div>
  );
}
