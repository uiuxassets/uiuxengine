import { fieldContract, fieldDesign } from "@uiuxengine/components";
import {
  type ComponentContract,
  type InferProps,
  isPartVisible,
  partAriaAttributes,
  slotAriaAttributes,
} from "@uiuxengine/core";
import {
  Children,
  type ComponentPropsWithRef,
  isValidElement,
  type ReactNode,
  useEffect,
  useId,
  useMemo,
} from "react";
import { FieldContext, type FieldControl } from "./behavior/field.ts";
import { isDev } from "./dev.ts";
import { renderParts } from "./parts.tsx";
import { reactComponents } from "./registry.ts";
import { useComponent } from "./use-component.ts";

type ContractProps = InferProps<typeof fieldContract>;

let controls: ReadonlyMap<unknown, ComponentContract> | undefined;

/**
 * The controls a field labels, with their contracts: the registered components its control slot
 * takes that name a labelable element. Read on first use, because the registry lists Field too.
 */
function controlTypes(): ReadonlyMap<unknown, ComponentContract> {
  const { accepts } = fieldContract.slots.control;
  controls ??= new Map(
    reactComponents
      .filter(({ contract }) => accepts.includes(contract.id) && contract.semantics.labelable)
      .map(({ component, contract }) => [component, contract]),
  );
  return controls;
}

export interface FieldProps
  extends Omit<ContractProps, "control">,
    Omit<ComponentPropsWithRef<"div">, keyof ContractProps | "children"> {
  /** The control, such as an `Input` or a `Select`. */
  children?: ReactNode;
  /** The control, as a spec gives it. `children` take precedence. */
  control?: ReactNode;
}

/**
 * A label, a description and an error around one control (ADR 0033). The label names the
 * control, and the description and the error, when shown, describe it. The control keeps its own
 * relationships first and adds the field's.
 */
export function Field({
  label,
  description,
  error,
  invalid,
  children,
  control,
  className,
  ...rest
}: FieldProps) {
  const content = children ?? control;
  const element = Children.toArray(content).find(isValidElement);
  const accepted = element ? controlTypes().get(element.type) : undefined;
  const baseId = useId();
  const partId = (part: string) => `${baseId}${part}`;
  const ownId = (element?.props as { id?: unknown } | undefined)?.id;
  const controlId = typeof ownId === "string" && ownId !== "" ? ownId : partId("control");

  const { props, rootProps } = useComponent(
    fieldContract,
    fieldDesign,
    { label, description, error, invalid, control: content },
    className,
  );

  const relations = accepted
    ? slotAriaAttributes(fieldContract, "control", accepted, {
        props,
        id: partId,
        shown: (part) => isPartVisible(fieldDesign, part, { props }),
      })
    : undefined;
  const attributes = relations?.item;
  const signature = JSON.stringify(attributes);
  // biome-ignore lint/correctness/useExhaustiveDependencies: the signature covers the attributes
  const field = useMemo<FieldControl | null>(
    () => (attributes ? { id: controlId, attributes } : null),
    [controlId, signature],
  );

  const unknown = element !== undefined && !accepted;
  useEffect(() => {
    if (!isDev || !unknown) return;
    const names = [...controlTypes().values()].map(
      ({ name }) => `<${name.charAt(0).toUpperCase()}${name.slice(1)}>`,
    );
    const list = new Intl.ListFormat("en", { type: "disjunction" }).format(names);
    console.error(`[uiuxengine] <Field> labels ${list}. Give another control its own label.`);
  }, [unknown]);

  return (
    <div {...rootProps} {...rest} className={rootProps.className}>
      <FieldContext.Provider value={field}>
        {renderParts(
          fieldDesign,
          { props },
          {
            text: (prop) => (props as Record<string, unknown>)[prop] as ReactNode,
            icon: () => null,
          },
          {
            label: {
              element: "label",
              props: {
                ...partAriaAttributes(fieldContract, "label", { props, id: partId }),
                id: partId("label"),
                htmlFor: relations?.labelFor ? controlId : undefined,
              },
            },
            control: { element: "div" },
            description: { props: { id: partId("description") } },
            error: { props: { id: partId("error") } },
          },
        )}
      </FieldContext.Provider>
    </div>
  );
}
