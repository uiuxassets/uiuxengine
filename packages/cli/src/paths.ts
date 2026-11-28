import { isAbsolute, relative } from "node:path";

const SEGMENT_PATTERN = /^[A-Za-z0-9_][A-Za-z0-9._-]*$/;

/**
 * Whether `path` is relative, uses `/`, and has only plain segments: no `..`, no `.`, no empty or
 * absolute parts, no backslashes or drive letters. Such a path can't leave the folder it's joined to.
 */
export function isPlainPath(path: string): boolean {
  return path.length <= 200 && path.split("/").every((segment) => SEGMENT_PATTERN.test(segment));
}

/** Whether the absolute `path` is inside the absolute `folder`, and not the folder itself. */
export function isInside(folder: string, path: string): boolean {
  const rest = relative(folder, path);
  return rest !== "" && !rest.startsWith("..") && !isAbsolute(rest);
}
