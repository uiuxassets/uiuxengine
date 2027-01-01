import {
  segmentContract,
  segmentDesign,
  segmentedControlContract,
  segmentedControlDesign,
} from "@uiuxengine/components";
import { type InferProps, indicatorSelectors } from "@uiuxengine/core";
import {
  type ComponentPropsWithRef,
  type ReactNode,
  type Ref,
  useEffect,
  useId,
  useMemo,
  useRef,
} from "react";
import { type ItemTypes, useItems } from "./behavior/collection.ts";
import { useControllableState } from "./behavior/controllable.ts";
import { useInDisabledFieldset } from "./behavior/fieldset.ts";
import { useIndicator } from "./behavior/indicator.ts";
import { isDev } from "./dev.ts";
import { renderParts } from "./parts.tsx";
import { Segment, type SegmentGroup, SegmentGroupContext } from "./segment.tsx";
import { useComponent } from "./use-component.ts";

type ContractProps = InferProps<typeof segmentedControlContract>;

export interface SegmentedControlProps
  extends Omit<ContractProps, "segments">,
    Omit<
      ComponentPropsWithRef<"div">,
      keyof ContractProps | "children" | "defaultValue" | "onChange"
    > {
  /** The checked segment's value, `null` for none. Passing it makes the control controlled. */
  value?: string | null;
  /** The value an uncontrolled control starts with, and returns to on a form reset. */
  defaultValue?: string | null;
  /** Called when a person or an authorized agent chooses a segment, or a form resets. */
  onValueChange?: (payload: { value: string | null }) => void;
  "aria-labelledby"?: string;
  /** The segments, as `<Segment>` elements. */
  children?: ReactNode;
  /** The segments, as a spec renders them. `children` take precedence. */
  segments?: ReactNode;
}

const itemTypes: ItemTypes = new Map([[Segment, segmentContract]]);

const indicator = indicatorSelectors(segmentedControlContract, segmentedControlDesign, [
  { contract: segmentContract, design: segmentDesign },
]);

/**
 * Chooses one of a few options shown side by side, as native radio buttons that share a name
 * (ADR 0048). The arrow keys, the tab stop, forms and `required` are each browser's own. A change
 * is a request; a controlled host accepts it by passing it back.
 */
export function SegmentedControl({
  size,
  accessibleLabel,
  name,
  required,
  disabled,
  value: controlledValue,
  defaultValue,
  onValueChange,
  "aria-labelledby": labelledBy,
  children,
  segments,
  className,
  ref,
  ...rest
}: SegmentedControlProps) {
  const items = useItems(children ?? segments, itemTypes);
  const value = useControllableState<string | null>({
    name: "SegmentedControl value",
    controlled: controlledValue,
    defaultValue,
    fallback: null,
    onChange: (next) => onValueChange?.({ value: next }),
  });
  const root = useRef<HTMLDivElement | null>(null);
  // Only a radio without its own `disabled` shows whether a fieldset disables the group.
  const radio = useMemo(
    () => ({
      get current() {
        return (
          root.current?.querySelector<HTMLElement>('input[type="radio"]:not([disabled])') ?? null
        );
      },
    }),
    [],
  );
  const inDisabledFieldset = useInDisabledFieldset(radio, disabled === true);
  useIndicator(root, indicator);
  const generatedName = useId();
  const groupName = name ?? generatedName;
  const shown = useRef(value.value);
  shown.current = value.value;

  const { request, initial } = value;
  useEffect(() => {
    const radios = () => [
      ...(root.current?.querySelectorAll<HTMLInputElement>('input[type="radio"]') ?? []),
    ];
    const form = radios()[0]?.form;
    if (!form) return;
    const onReset = () => {
      request(initial);
      // The form resets the radios after this event, so they show what the host kept.
      setTimeout(() => {
        for (const radio of radios()) radio.checked = radio.value === shown.current;
      });
    };
    // A generated name only groups the radios, so it isn't submitted.
    const onFormData = (event: FormDataEvent) => {
      if (name === undefined) event.formData.delete(generatedName);
    };
    form.addEventListener("reset", onReset);
    form.addEventListener("formdata", onFormData);
    return () => {
      form.removeEventListener("reset", onReset);
      form.removeEventListener("formdata", onFormData);
    };
  }, [request, initial, name, generatedName]);

  const stale =
    value.value !== null && !items.collection.items.has(value.value) ? value.value : null;
  const problems = [
    ...items.issues.map((issue) => `segments ${issue.path}: ${issue.message}`),
    ...(items.unread > 0 ? [`${items.unread} children aren't <Segment> elements.`] : []),
    ...(stale === null ? [] : [`The value "${stale}" isn't the value of any segment.`]),
  ].join("\n");
  useEffect(() => {
    if (isDev && problems) console.error(`[uiuxengine] <SegmentedControl> ${problems}`);
  }, [problems]);

  const unnamed = accessibleLabel === undefined && labelledBy === undefined;
  useEffect(() => {
    if (!isDev || !unnamed) return;
    console.error(
      "[uiuxengine] <SegmentedControl> has no accessible name. Set accessibleLabel or aria-labelledby.",
    );
  }, [unnamed]);

  const { props, rootProps } = useComponent(
    segmentedControlContract,
    segmentedControlDesign,
    {
      size,
      accessibleLabel,
      name,
      required,
      disabled,
      segments: items.children.map(({ node }) => node),
    },
    className,
    { value: value.value },
  );

  const group = useMemo<SegmentGroup>(
    () => ({
      name: groupName,
      size: props.size,
      value: value.value,
      required: required === true,
      disabled: disabled === true,
      inDisabledFieldset,
      request: (next) => request(next),
    }),
    [groupName, props.size, value.value, required, disabled, inDisabledFieldset, request],
  );

  const setRef = (element: HTMLDivElement | null) => {
    root.current = element;
    if (typeof ref === "function") ref(element);
    else if (ref) (ref as { current: HTMLDivElement | null }).current = element;
  };

  return (
    // biome-ignore lint/a11y/useAriaPropsSupportedByRole: the role is radiogroup, from the contract
    <div {...rest} {...rootProps} ref={setRef as Ref<HTMLDivElement>} aria-labelledby={labelledBy}>
      <SegmentGroupContext.Provider value={group}>
        {renderParts(
          segmentedControlDesign,
          { props: props as Record<string, unknown> },
          {
            text: () => null,
            icon: () => null,
            itemKey: (_, index) => items.children[index]?.key,
          },
        )}
      </SegmentGroupContext.Provider>
    </div>
  );
}
