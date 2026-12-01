import { createContext, useContext } from "react";

/** What a Field gives its control's labelable element (ADR 0033). */
export interface FieldControl {
  /** The id the Field's label points at. */
  id: string;
  /** Relationships and states from the Field: `aria-describedby`, `aria-invalid` and the rest. */
  attributes: Readonly<Record<string, string>>;
}

export const FieldContext = createContext<FieldControl | null>(null);

/** The Field around a control, if any. Internal to the package. */
export function useFieldControl(): FieldControl | null {
  return useContext(FieldContext);
}

/** A control's own relationships merged with its Field's: its own come first. */
export function withField(
  field: FieldControl | null,
  own: {
    id?: string | undefined;
    labelledBy?: string | undefined;
    describedBy?: string | undefined;
    invalid?: boolean | undefined;
  },
) {
  const attributes = field?.attributes ?? {};
  const describedBy = [own.describedBy, attributes["aria-describedby"]].filter(Boolean).join(" ");
  return {
    id: own.id ?? field?.id,
    labelledBy: own.labelledBy ?? attributes["aria-labelledby"],
    describedBy: describedBy === "" ? undefined : describedBy,
    invalid: own.invalid === true || attributes["aria-invalid"] === "true",
  };
}
