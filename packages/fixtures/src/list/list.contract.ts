import { defineContract, event, keyOf, prop, slot, state } from "@uiuxengine/core";

export const listContract = defineContract({
  id: "fixture.list",
  name: "list",
  version: "0.0.0",
  description:
    "A list of list items, named for assistive technology by its label, in which several can be selected.",
  props: {
    label: prop.text({ required: true }),
  },
  slots: {
    items: slot.content({ accepts: ["fixture.list-item"], multiple: true, required: true }),
  },
  state: {
    value: state.list({ event: "valueChange", description: "The keys of the selected items." }),
  },
  events: {
    valueChange: event({ payload: { value: prop.list() } }),
  },
  constraints: [keyOf("value", "items")],
  semantics: {
    role: "listbox",
    nativeElement: "div",
    label: "label",
    multiselectable: true,
    activeDescendant: "root",
  },
});
