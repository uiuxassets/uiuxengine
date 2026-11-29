import { defineContract, prop, state } from "@uiuxengine/core";

export const optionContract = defineContract({
  id: "engine.option",
  name: "option",
  version: "0.3.0",
  description: "One choice in a select's list.",
  guidelines: [
    "Use only inside a select.",
    "Values are unique within a select and stay the same when labels change; the label is what people read.",
    "Disable an option that can't be chosen now rather than removing it, so the list keeps its shape.",
  ],
  props: {
    value: prop.text({
      required: true,
      maxLength: 200,
      description: "Identifies the option. The select's value is the chosen option's value.",
    }),
    label: prop.text({ required: true, maxLength: 120, description: "The text people read." }),
    disabled: prop.boolean({ default: false, description: "Shown, but can't be chosen." }),
  },
  item: { key: "value", text: "label", disabled: "disabled" },
  // Set by the select: `selected` from its value, `active` from its keyboard or pointer position.
  state: {
    active: state.boolean({ description: "The option the keyboard or pointer is on." }),
    selected: state.boolean({ description: "The option the select's value names." }),
  },
  semantics: {
    role: "option",
    nativeElement: "div",
    states: { selected: "aria-selected", disabled: "aria-disabled" },
  },
});
