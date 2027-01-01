import { type ChangeEvent, useEffect, useRef, useState } from "react";
import { useControllableState } from "./controllable.ts";

type TextElement = HTMLInputElement | HTMLTextAreaElement;

/**
 * The value of a native text control, shared by Input and Textarea (ADR 0033). An edit is a request
 * to change the value. While a person composes text with an input method, the control keeps their
 * draft and reports once, at the end, so neither the host's value nor its writes interrupt the
 * composition. A form's reset asks for the first value again. Internal to the package.
 */
export function useTextValue<E extends TextElement>(options: {
  name: string;
  value: string | null | undefined;
  defaultValue: string | null | undefined;
  onValueChange: ((payload: { value: string }) => void) | undefined;
  onValueCommit: ((payload: { value: string }) => void) | undefined;
}) {
  const { onValueChange, onValueCommit } = options;
  const element = useRef<E | null>(null);
  const { value, initial, request } = useControllableState<string | null>({
    name: options.name,
    controlled: options.value,
    defaultValue: options.defaultValue,
    fallback: "",
    onChange: (next) => onValueChange?.({ value: next ?? "" }),
  });

  // The person's text while they compose, shown instead of the value until the composition ends.
  const [draft, setDraft] = useState<string | null>(null);
  // The text a composition ended with, so an engine's last input event doesn't report it again.
  const composed = useRef<string | null>(null);

  useEffect(() => {
    const control = element.current;
    const form = control?.form;
    if (!control) return;
    const onCommit = () => onValueCommit?.({ value: control.value });
    const onReset = () => request(initial ?? "");
    control.addEventListener("change", onCommit);
    form?.addEventListener("reset", onReset);
    return () => {
      control.removeEventListener("change", onCommit);
      form?.removeEventListener("reset", onReset);
    };
  }, [onValueCommit, request, initial]);

  return {
    element,
    /** Empties the control, as an edit does. */
    clear: () => {
      setDraft(null);
      composed.current = null;
      request("");
    },
    /** Goes on the native control. */
    props: {
      value: draft ?? value ?? "",
      onChange: (event: ChangeEvent<E>) => {
        const text = event.target.value;
        if (draft !== null || (event.nativeEvent as InputEvent).isComposing) {
          setDraft(text);
          return;
        }
        const repeated = composed.current === text;
        composed.current = null;
        if (!repeated) request(text);
      },
      onCompositionStart: (event: { currentTarget: E }) => {
        setDraft(event.currentTarget.value);
      },
      onCompositionEnd: (event: { currentTarget: E }) => {
        const text = event.currentTarget.value;
        setDraft(null);
        composed.current = text;
        request(text);
      },
    },
  };
}
