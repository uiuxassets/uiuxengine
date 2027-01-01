import {
  createContext,
  type MouseEvent,
  type ReactNode,
  useCallback,
  useContext,
  useId,
  useRef,
} from "react";

/** What an owner gives the item with a key: its owner-set state, element id and handlers. */
export interface ItemBinding {
  state: Readonly<Record<string, boolean>>;
  id: string;
  onPointerMove: () => void;
  onClick: (event: MouseEvent) => void;
}

/** The owner of a collection, as its items see it. */
export interface ItemOwner {
  item: (key: string) => ItemBinding | undefined;
}

const ItemOwnerContext = createContext<ItemOwner | null>(null);

export function ItemOwnerProvider({ owner, children }: { owner: ItemOwner; children: ReactNode }) {
  return <ItemOwnerContext.Provider value={owner}>{children}</ItemOwnerContext.Provider>;
}

/**
 * The binding the owner gives an item, or undefined outside an owner. An item has no prop a host
 * could set its owner-set state with, so assistive technology hears what the owner decided.
 */
export function useItemBinding(key: string): ItemBinding | undefined {
  return useContext(ItemOwnerContext)?.item(key);
}

/**
 * Element ids for items, generated per key and kept while the owner is mounted. An id is never
 * derived from a key, so any string is a safe key. The function is stable.
 */
export function useItemIds(): (key: string) => string {
  const base = useId();
  const ids = useRef(new Map<string, string>());
  return useCallback(
    (key: string) => {
      let id = ids.current.get(key);
      if (id === undefined) {
        id = `${base}item-${ids.current.size}`;
        ids.current.set(key, id);
      }
      return id;
    },
    [base],
  );
}
