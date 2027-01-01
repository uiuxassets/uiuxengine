import {
  badgeContract,
  barContract,
  buttonContract,
  checkboxContract,
  codeBlockContract,
  dialogContract,
  disclosureContract,
  documentTabContract,
  documentTabListContract,
  fieldContract,
  headingContract,
  inputContract,
  linkButtonContract,
  linkContract,
  menuContract,
  menuItemContract,
  navContract,
  navGroupContract,
  navItemContract,
  optionContract,
  panelContract,
  popoverContract,
  searchFieldContract,
  searchItemContract,
  searchListContract,
  segmentContract,
  segmentedControlContract,
  selectContract,
  splitterContract,
  stackContract,
  tabContract,
  tabListContract,
  tabPanelContract,
  textareaContract,
  textContract,
  toolbarContract,
  tooltipContract,
} from "@uiuxengine/components";
import type {
  ComponentContract,
  ControllableStateName,
  EventName,
  EventPayload,
  InferProps,
  InferState,
} from "@uiuxengine/core";
import type { ComponentType, ReactNode } from "react";
import { Badge } from "./badge.tsx";
import { Bar } from "./bar.tsx";
import { Button } from "./button.tsx";
import { Checkbox } from "./checkbox.tsx";
import { CodeBlock } from "./code-block.tsx";
import { Dialog } from "./dialog.tsx";
import { Disclosure } from "./disclosure.tsx";
import { DocumentTab, DocumentTabList } from "./document-tabs.tsx";
import { Field } from "./field.tsx";
import { Heading } from "./heading.tsx";
import { Input } from "./input.tsx";
import { Link } from "./link.tsx";
import { LinkButton } from "./link-button.tsx";
import { Menu } from "./menu.tsx";
import { MenuItem } from "./menu-item.tsx";
import { Nav, NavGroup, NavItem } from "./nav.tsx";
import { Option } from "./option.tsx";
import { Panel } from "./panel.tsx";
import { Popover } from "./popover.tsx";
import { SearchField, SearchItem, SearchList } from "./search.tsx";
import { Segment } from "./segment.tsx";
import { SegmentedControl } from "./segmented-control.tsx";
import { Select } from "./select.tsx";
import { Splitter } from "./splitter.tsx";
import { Stack } from "./stack.tsx";
import { Tab, TabList, TabPanel } from "./tabs.tsx";
import { Text } from "./text.tsx";
import { Textarea } from "./textarea.tsx";
import { Toolbar } from "./toolbar.tsx";
import { Tooltip } from "./tooltip.tsx";

/** The React prop that receives a contract event: `press` is `onPress`. */
export function eventProp(event: string): string {
  return `on${event.charAt(0).toUpperCase()}${event.slice(1)}`;
}

type EventProps<C extends ComponentContract> = {
  [E in EventName<C> as `on${Capitalize<E>}`]?: EventPayload<C, E> extends undefined
    ? () => void
    : (payload: EventPayload<C, E>) => void;
};

/** Controllable state, which the spec runtime holds and passes in as controlled props. */
type StateProps<C extends ComponentContract> = {
  [K in ControllableStateName<C>]?: K extends keyof InferState<C> ? InferState<C>[K] : never;
};

type ContentSlotName<C extends ComponentContract> = {
  [K in keyof C["slots"]]: C["slots"][K] extends { kind: "content" } ? K : never;
}[keyof C["slots"]] &
  string;

/**
 * What the spec renderer passes to a component: validated props and slots, with content slots as
 * rendered nodes, controllable state as controlled props, and event handlers with their payloads.
 */
export type SpecProps<C extends ComponentContract> = Omit<InferProps<C>, ContentSlotName<C>> & {
  [K in ContentSlotName<C>]?: ReactNode;
} & StateProps<C> &
  EventProps<C>;

export interface RegisteredComponent {
  contract: ComponentContract;
  component: ComponentType<Record<string, unknown>>;
}

/**
 * Pairs a contract with its React component. The component must accept everything a validated
 * spec can contain, which TypeScript checks here.
 */
export function defineReactComponent<C extends ComponentContract>(entry: {
  contract: C;
  component: ComponentType<SpecProps<C>>;
}): RegisteredComponent {
  return entry as unknown as RegisteredComponent;
}

/** Every React component, one per Engine definition. */
export const reactComponents: readonly RegisteredComponent[] = [
  defineReactComponent({ contract: buttonContract, component: Button }),
  defineReactComponent({ contract: inputContract, component: Input }),
  defineReactComponent({ contract: textareaContract, component: Textarea }),
  defineReactComponent({ contract: menuItemContract, component: MenuItem }),
  defineReactComponent({ contract: menuContract, component: Menu }),
  defineReactComponent({ contract: optionContract, component: Option }),
  defineReactComponent({ contract: selectContract, component: Select }),
  defineReactComponent({ contract: checkboxContract, component: Checkbox }),
  defineReactComponent({ contract: segmentContract, component: Segment }),
  defineReactComponent({ contract: segmentedControlContract, component: SegmentedControl }),
  defineReactComponent({ contract: tabContract, component: Tab }),
  defineReactComponent({ contract: tabListContract, component: TabList }),
  defineReactComponent({ contract: fieldContract, component: Field }),
  defineReactComponent({ contract: linkButtonContract, component: LinkButton }),
  defineReactComponent({ contract: tooltipContract, component: Tooltip }),
  defineReactComponent({ contract: toolbarContract, component: Toolbar }),
  defineReactComponent({ contract: codeBlockContract, component: CodeBlock }),
  defineReactComponent({ contract: linkContract, component: Link }),
  defineReactComponent({ contract: badgeContract, component: Badge }),
  defineReactComponent({ contract: headingContract, component: Heading }),
  defineReactComponent({ contract: textContract, component: Text }),
  defineReactComponent({ contract: stackContract, component: Stack }),
  defineReactComponent({ contract: disclosureContract, component: Disclosure }),
  defineReactComponent({ contract: tabPanelContract, component: TabPanel }),
  defineReactComponent({ contract: dialogContract, component: Dialog }),
  defineReactComponent({ contract: splitterContract, component: Splitter }),
  defineReactComponent({ contract: navItemContract, component: NavItem }),
  defineReactComponent({ contract: navGroupContract, component: NavGroup }),
  defineReactComponent({ contract: navContract, component: Nav }),
  defineReactComponent({ contract: barContract, component: Bar }),
  defineReactComponent({ contract: panelContract, component: Panel }),
  defineReactComponent({ contract: popoverContract, component: Popover }),
  defineReactComponent({ contract: searchFieldContract, component: SearchField }),
  defineReactComponent({ contract: searchItemContract, component: SearchItem }),
  defineReactComponent({ contract: searchListContract, component: SearchList }),
  defineReactComponent({ contract: documentTabContract, component: DocumentTab }),
  defineReactComponent({ contract: documentTabListContract, component: DocumentTabList }),
];

/**
 * The Engine's components and a host's own, by id. Host components are blocks, other packages and
 * the project's components. Throws when two have the same id. Specs can't use the ones whose
 * contract says `specs: false`, which `validateSpec` rejects.
 */
export function componentsById(
  host: readonly RegisteredComponent[] = [],
): ReadonlyMap<string, RegisteredComponent> {
  const byId = new Map<string, RegisteredComponent>();
  for (const entry of [...reactComponents, ...host]) {
    if (byId.has(entry.contract.id)) {
      throw new Error(`${entry.contract.id} is registered twice.`);
    }
    byId.set(entry.contract.id, entry);
  }
  return byId;
}
