import { defineContract, event, prop, slot, state } from "@uiuxengine/core";

export const inputContract = defineContract({
  id: "uiux.input",
  name: "input",
  version: "0.2.0",
  description:
    "A single line of text that a person types. Takes part in forms like a native input.",
  guidelines: [
    "Name every input: put it in a field, or use accessibleLabel or a label element that points at its id.",
    "The placeholder is an example of what to type, not a label, and it disappears as a person types.",
    "Act on valueCommit, when a person leaves the field or presses Enter, rather than on every keystroke.",
    "Set invalid while the host shows a validation message for it. The input doesn't set it by itself.",
  ],
  props: {
    type: prop.enum(["text", "email", "url", "tel"], {
      default: "text",
      description: "What kind of text it takes. The browser checks email and url values.",
    }),
    accessibleLabel: prop.text({
      maxLength: 160,
      description: "Accessible name, when no field or label element names the input.",
    }),
    placeholder: prop.text({ maxLength: 120, description: "An example of what to type." }),
    name: prop.text({ maxLength: 120, description: "The field name the value is submitted as." }),
    autoComplete: prop.text({
      maxLength: 120,
      description: "What the browser may fill in, such as 'email' or 'off'.",
    }),
    required: prop.boolean({ default: false, description: "A form can't be submitted empty." }),
    minLength: prop.number({
      min: 0,
      integer: true,
      description: "The fewest characters a person may submit.",
    }),
    maxLength: prop.number({
      min: 0,
      integer: true,
      description: "The most characters a person can type.",
    }),
    readOnly: prop.boolean({
      default: false,
      description: "Shows the value and submits it, but a person can't change it.",
    }),
    disabled: prop.boolean({ default: false, description: "Prevents interaction." }),
    invalid: prop.boolean({
      default: false,
      description: "Marks the value as invalid, while the host shows why.",
    }),
  },
  slots: {
    icon: slot.icon({ description: "Icon before the value or placeholder." }),
  },
  state: {
    value: state.text({ event: "valueChange", initial: "", description: "The text." }),
  },
  events: {
    valueChange: event({
      description:
        "A person edited the text, once per edit and once for a whole composition, or a form reset the input.",
      payload: {
        value: prop.text({ nullable: true, description: "The text after the edit or reset." }),
      },
    }),
    valueCommit: event({
      description: "A person left the field after an edit, or pressed Enter.",
      payload: { value: prop.text({ description: "The text the person left in the field." }) },
    }),
  },
  semantics: {
    role: "generic",
    nativeElement: "div",
    parts: {
      input: {
        role: "textbox",
        nativeElement: "input",
        label: "accessibleLabel",
        states: { invalid: "aria-invalid" },
      },
    },
    labelable: "input",
  },
});
