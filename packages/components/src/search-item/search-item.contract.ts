import { defineContract, prop, slot, state } from "@uiuxengine/core";

export const searchItemContract = defineContract({
  id: "uiux.search-item",
  name: "searchItem",
  version: "0.1.0",
  description: "One result in a search list: a link, or something its host opens.",
  guidelines: [
    "Use only inside a search list.",
    "The label is the name of what was found. The detail says what it is or where, such as 'Component', and is short.",
    "Give a result that has an address an href, so it opens in a new tab like any link.",
    "Values are unique within a list and stay the same when labels change.",
    "Give all the items beside each other an icon, or none of them.",
  ],
  props: {
    value: prop.text({
      required: true,
      maxLength: 200,
      description: "Identifies the result, and is what itemPress reports.",
    }),
    label: prop.text({ required: true, maxLength: 120, description: "The name of the result." }),
    detail: prop.text({ maxLength: 120, description: "What it is, or where. Muted, at the end." }),
    href: prop.destination({ description: "Where the result goes, when it is a link." }),
  },
  slots: {
    icon: slot.icon({ description: "Icon before the label." }),
  },
  item: { key: "value", text: "label" },
  // Set by the list, from the field's arrow keys or the pointer.
  state: {
    active: state.boolean({ description: "The result Enter opens." }),
  },
  semantics: { role: "option", nativeElement: "div", states: { active: "aria-selected" } },
  specs: false,
});
