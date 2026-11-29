import { defineContract, prop, slot, state } from "@uiuxengine/core";

export const listItemContract = defineContract({
  id: "fixture.list-item",
  name: "listItem",
  version: "0.0.0",
  description: "A row with a leading icon, a label over a detail line, and a chevron.",
  props: {
    size: prop.enum(["sm", "md"], { default: "md" }),
    value: prop.text({ required: true }),
    label: prop.text({ required: true }),
    detail: prop.text(),
    disabled: prop.boolean({ default: false }),
  },
  slots: {
    leadingIcon: slot.icon(),
  },
  item: { key: "value", text: "label", disabled: "disabled" },
  // Set by the list that contains the item.
  state: {
    active: state.boolean(),
    selected: state.boolean(),
  },
  semantics: {
    role: "option",
    nativeElement: "div",
    states: { disabled: "aria-disabled", selected: "aria-selected" },
  },
});
