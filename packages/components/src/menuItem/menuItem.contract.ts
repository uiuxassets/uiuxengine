import { defineContract, prop, state } from "@uiuxengine/core";

export const menuItemContract = defineContract({
  id: "engine.menu-item",
  name: "menuItem",
  version: "0.1.0",
  description: "One command in a menu.",
  guidelines: [
    "Use only inside a menu.",
    "Labels are short verbs or verb phrases, for example 'Duplicate'. End with an ellipsis when the command asks for more before it runs, for example 'Rename…'.",
    "Values are unique within a menu and stay the same when labels change; the menu reports the value of the item that was pressed.",
    "Disable an item that can't run now rather than removing it. It stays focusable, so people still find it and hear that it's unavailable.",
  ],
  props: {
    value: prop.text({
      required: true,
      maxLength: 200,
      description: "Identifies the item. The menu's itemPress reports it.",
    }),
    label: prop.text({ required: true, maxLength: 120, description: "The text people read." }),
    disabled: prop.boolean({
      default: false,
      description: "Shown and focusable, but pressing it does nothing.",
    }),
  },
  item: { key: "value", text: "label", disabled: "disabled" },
  // Set by the menu, from focus or the pointer.
  state: {
    active: state.boolean({ description: "The item that has focus or the pointer." }),
  },
  semantics: {
    role: "menuitem",
    nativeElement: "button",
    states: { disabled: "aria-disabled" },
  },
});
