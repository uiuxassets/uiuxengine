export type IssueCode =
  | "not_object"
  | "unknown_prop"
  | "unknown_component"
  | "unknown_slot"
  | "unknown_event"
  | "unknown_action"
  | "unknown_destination"
  | "unknown_icon"
  | "unknown_state"
  | "unknown_shared"
  | "unknown_key"
  | "duplicate_key"
  | "invalid_type"
  | "invalid_enum"
  | "invalid_icon"
  | "invalid_payload"
  | "out_of_range"
  | "too_long"
  | "missing_required"
  | "constraint"
  | "invalid_definition";

export interface Issue {
  code: IssueCode;
  /** Where the problem is, as a dot path from the validated value, for example `props.size`. */
  path: string;
  message: string;
}

export type Result<T> = { ok: true; value: T; issues: Issue[] } | { ok: false; issues: Issue[] };

export function joinPath(base: string, key: string): string {
  return base ? `${base}.${key}` : key;
}
