/** A `major.minor.patch` version, without prerelease or build parts. */
type Version = readonly [number, number, number];

function parse(version: string): Version | undefined {
  const match = /^(\d+)\.(\d+)\.(\d+)$/.exec(version.trim());
  if (!match) return undefined;
  return [Number(match[1]), Number(match[2]), Number(match[3])];
}

function compare(a: Version, b: Version): number {
  for (let index = 0; index < 3; index++) {
    const difference = (a[index] ?? 0) - (b[index] ?? 0);
    if (difference !== 0) return difference;
  }
  return 0;
}

/** Whether `version` comes before `other`. False when either isn't `major.minor.patch`. */
export function isOlder(version: string, other: string): boolean {
  const [a, b] = [parse(version), parse(other)];
  return a !== undefined && b !== undefined && compare(a, b) < 0;
}

/** The upper bound of a caret range: the next version that may break. */
function caretLimit([major, minor, patch]: Version): Version {
  if (major > 0) return [major + 1, 0, 0];
  if (minor > 0) return [0, minor + 1, 0];
  return [0, 0, patch + 1];
}

/**
 * Whether `version` is in `range`. Ranges are what Engine items declare: an exact version,
 * `^x.y.z`, or comparators (`>=`, `>`, `<=`, `<`, `=`) separated by spaces, which all must hold.
 * Throws on anything else, so a malformed range is never read as "compatible".
 */
export function satisfies(version: string, range: string): boolean {
  const target = parse(version);
  if (!target) throw new Error(`"${version}" isn't a version.`);
  const comparators = range.trim().split(/\s+/);
  return comparators.every((comparator) => {
    const match = /^(\^|>=|<=|>|<|=)?(.+)$/.exec(comparator);
    const bound = match?.[2] ? parse(match[2]) : undefined;
    if (!match || !bound) throw new Error(`"${range}" isn't a version range.`);
    const order = compare(target, bound);
    switch (match[1]) {
      case "^":
        return order >= 0 && compare(target, caretLimit(bound)) < 0;
      case ">=":
        return order >= 0;
      case "<=":
        return order <= 0;
      case ">":
        return order > 0;
      case "<":
        return order < 0;
      default:
        return order === 0;
    }
  });
}
