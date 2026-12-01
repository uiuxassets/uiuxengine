import { isAbsolute, relative, resolve } from "node:path";

/** Relative, `/`-separated, plain segments only. Also the pattern of file paths in item schemas. */
export const PLAIN_PATH_PATTERN = /^[A-Za-z0-9_][A-Za-z0-9._-]*(?:\/[A-Za-z0-9_][A-Za-z0-9._-]*)*$/;

/** The longest path `isPlainPath` accepts. */
export const MAX_PATH_LENGTH = 200;

/**
 * Whether `path` is relative, uses `/`, and has only plain segments: no `..`, no `.`, no empty or
 * absolute parts, no backslashes or drive letters. Such a path can't leave the folder it's joined to.
 */
export function isPlainPath(path: string): boolean {
  return path.length <= MAX_PATH_LENGTH && PLAIN_PATH_PATTERN.test(path);
}

/** Whether the absolute `path` is inside the absolute `folder`, and not the folder itself. */
export function isInside(folder: string, path: string): boolean {
  const rest = relative(folder, path);
  return rest !== "" && !rest.startsWith("..") && !isAbsolute(rest);
}

/**
 * The absolute path of a project path that the CLI writes to or serves, which must be inside the
 * project. Throws for one that leaves it, such as `../shared` or `/tmp/blocks`.
 */
export function projectPath(root: string, path: string, name: string): string {
  const absolute = resolve(root, path);
  if (!isInside(root, absolute)) throw new Error(`${name} "${path}" is outside the project.`);
  return absolute;
}
