import { type Collection, isEnabled } from "./collection.ts";

export type Move = "next" | "previous" | "first" | "last" | "pageNext" | "pagePrevious";

/** How many items Page Up and Page Down move. */
export const PAGE_SIZE = 10;

function scan(collection: Collection, from: number, step: 1 | -1): string | null {
  for (let index = from; index >= 0 && index < collection.keys.length; index += step) {
    const key = collection.keys[index] ?? null;
    if (isEnabled(collection, key)) return key;
  }
  return null;
}

export function firstEnabled(collection: Collection): string | null {
  return scan(collection, 0, 1);
}

export function lastEnabled(collection: Collection): string | null {
  return scan(collection, collection.keys.length - 1, -1);
}

/**
 * The key a move makes active, skipping disabled items, without wrapping. At an end, the active
 * key stays. With no active key, moving forward starts at the first item and back at the last.
 */
export function moveActive(
  collection: Collection,
  active: string | null,
  move: Move,
): string | null {
  const index = active === null ? -1 : (collection.items.get(active)?.index ?? -1);
  switch (move) {
    case "first":
      return firstEnabled(collection) ?? active;
    case "last":
      return lastEnabled(collection) ?? active;
    case "next":
      return (index === -1 ? firstEnabled(collection) : scan(collection, index + 1, 1)) ?? active;
    case "previous":
      return (index === -1 ? lastEnabled(collection) : scan(collection, index - 1, -1)) ?? active;
    case "pageNext":
    case "pagePrevious": {
      const step = move === "pageNext" ? "next" : "previous";
      let key = active;
      for (let count = 0; count < PAGE_SIZE; count++) key = moveActive(collection, key, step);
      return key;
    }
  }
}

/**
 * The active key after the collection changed. An item that is still there and enabled stays
 * active wherever it moved. An active item that was removed or disabled hands over to the next
 * enabled item after its old position, else the previous one, else none.
 */
export function repairActive(
  collection: Collection,
  active: string | null,
  previous: Collection,
): string | null {
  if (active === null || isEnabled(collection, active)) return active;
  const current = collection.items.get(active);
  const index = current?.index ?? previous.items.get(active)?.index;
  if (index === undefined) return null;
  const after = current ? index + 1 : index;
  return (
    scan(collection, after, 1) ?? scan(collection, Math.min(after, collection.keys.length) - 1, -1)
  );
}
