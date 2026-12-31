import { defineContract, event, prop, state } from "@uiuxengine/core";

export const checkboxContract = defineContract({
  id: "uiux.checkbox",
  name: "checkbox",
  version: "0.2.0",
  description:
    "Turns one choice on or off, in a box with a check. Takes part in forms like a native checkbox.",
  guidelines: [
    "Use a checkbox for a choice a person composes and then submits or applies, such as a filter or a setting in a form.",
    "The label says what checking it does, for example 'Email me the changelog'. Avoid negatives such as 'Don't email me'.",
    "In a field, the field's label names it and its own label describes it.",
    "Set invalid while the host shows why the choice is wrong, as for any field.",
  ],
  props: {
    label: prop.text({
      maxLength: 120,
      description: "What checking it chooses, shown next to it.",
    }),
    accessibleLabel: prop.text({
      maxLength: 160,
      description: "Accessible name, when no label, field or label element names it.",
    }),
    name: prop.text({ maxLength: 120, description: "The field name the value is submitted as." }),
    value: prop.text({
      default: "on",
      maxLength: 120,
      description: "What a checked box submits. Nothing is submitted while it's unchecked.",
    }),
    required: prop.boolean({
      default: false,
      description: "A form can't be submitted until it's checked.",
    }),
    disabled: prop.boolean({ default: false, description: "Prevents interaction." }),
    invalid: prop.boolean({
      default: false,
      description: "Marks the choice as invalid, while the host shows why.",
    }),
  },
  state: {
    checked: state.boolean({ event: "checkedChange", description: "Whether it's checked." }),
  },
  events: {
    checkedChange: event({
      description: "A person checked or unchecked it, or a form reset it.",
      payload: { checked: prop.boolean({ description: "Whether it's now checked." }) },
    }),
  },
  semantics: {
    role: "generic",
    nativeElement: "label",
    parts: {
      input: {
        role: "checkbox",
        nativeElement: "input",
        nativeType: "checkbox",
        covers: "box",
        label: "accessibleLabel",
        visibleLabel: "label",
        states: { checked: "aria-checked", invalid: "aria-invalid" },
      },
    },
    labelable: "input",
  },
});
