import { textareaContract, textareaDesign } from "@uiuxengine/components";
import { type InferProps, partAriaAttributes } from "@uiuxengine/core";
import {
  type ComponentPropsWithRef,
  type CSSProperties,
  type MouseEvent,
  type Ref,
  useEffect,
} from "react";
import { useFieldControl, withField } from "./behavior/field.ts";
import { useInDisabledFieldset } from "./behavior/fieldset.ts";
import { useTextValue } from "./behavior/text.ts";
import { isDev, mayHaveLabel } from "./dev.ts";
import { renderParts } from "./parts.tsx";
import { useComponent } from "./use-component.ts";

type ContractProps = InferProps<typeof textareaContract>;

export interface TextareaProps
  extends ContractProps,
    Omit<
      ComponentPropsWithRef<"textarea">,
      keyof ContractProps | "value" | "defaultValue" | "onChange" | "children"
    > {
  /** The text. Passing it makes the textarea controlled; `null` shows an empty field. */
  value?: string | null;
  /** The text an uncontrolled textarea starts with, and returns to on a form reset. */
  defaultValue?: string | null;
  /** Called for each edit, once for a whole composition, and when a form resets the textarea. */
  onValueChange?: (payload: { value: string }) => void;
  /** Called when a person leaves the field after an edit. */
  onValueCommit?: (payload: { value: string }) => void;
  /** Goes on the root, which draws the field, as data attributes do. Others go on the `<textarea>`. */
  className?: string;
  style?: CSSProperties;
}

/**
 * Several lines of text in a native `<textarea>` (ADR 0061). An edit is a request to change the value,
 * reported once for a whole composition.
 */
export function Textarea({
  size,
  font,
  rows,
  accessibleLabel,
  placeholder,
  name,
  autoComplete,
  required,
  minLength,
  maxLength,
  readOnly,
  disabled,
  invalid: ownInvalid,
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
}: TextareaProps) {
  const { id, labelledBy, describedBy, invalid } = withField(useFieldControl(), {
    id: ownId,
    labelledBy: ownLabelledBy,
    describedBy: ownDescribedBy,
    invalid: ownInvalid,
  });
  const text = useTextValue<HTMLTextAreaElement>({
    name: "Textarea value",
    value: controlledValue,
    defaultValue,
    onValueChange,
    onValueCommit,
  });
  const textarea = text.element;
  const inDisabledFieldset = useInDisabledFieldset(textarea, disabled === true);

  const unnamed = accessibleLabel === undefined && labelledBy === undefined;
  useEffect(() => {
    if (!isDev || !unnamed || mayHaveLabel(textarea.current)) return;
    console.error(
      "[uiuxengine] <Textarea> has no accessible name. Put it in a <Field>, or set accessibleLabel, aria-labelledby, or a <label> whose htmlFor is the textarea's id.",
    );
  }, [unnamed, textarea]);

  const { props, rootProps } = useComponent(
    textareaContract,
    textareaDesign,
    {
      size,
      font,
      rows,
      accessibleLabel,
      placeholder,
      name,
      autoComplete,
      required,
      minLength,
      maxLength,
      readOnly,
      disabled: disabled === true || inDisabledFieldset,
      invalid,
    },
    className,
  );

  // A press on the box around the text focuses the text.
  const onMouseDown = (event: MouseEvent<HTMLDivElement>) => {
    if (event.target === textarea.current || disabled) return;
    event.preventDefault();
    textarea.current?.focus();
  };

  const data = Object.fromEntries(Object.entries(rest).filter(([key]) => key.startsWith("data-")));
  const attributes = Object.fromEntries(
    Object.entries(rest).filter(([key]) => !key.startsWith("data-")),
  );

  const setRef = (element: HTMLTextAreaElement | null) => {
    textarea.current = element;
    if (typeof ref === "function") ref(element);
    else if (ref) (ref as { current: HTMLTextAreaElement | null }).current = element;
  };

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: the press only moves focus to the textarea, which takes the keys
    <div {...rootProps} {...data} style={style} onMouseDown={onMouseDown}>
      {renderParts(
        textareaDesign,
        { props },
        {
          text: () => null,
          icon: () => null,
        },
        {
          textarea: {
            element: "textarea",
            props: {
              ...attributes,
              ...partAriaAttributes(textareaContract, "textarea", { props, id: () => "" }),
              ref: setRef as Ref<HTMLTextAreaElement>,
              id,
              rows: props.rows,
              name,
              placeholder,
              autoComplete,
              required,
              minLength,
              maxLength,
              readOnly,
              disabled: disabled === true,
              ...text.props,
              "aria-labelledby": labelledBy,
              "aria-describedby": describedBy,
            },
          },
        },
      )}
    </div>
  );
}
