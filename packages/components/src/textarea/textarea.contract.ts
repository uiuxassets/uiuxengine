import { defineContract, event, prop, state } from "@uiuxengine/core";
import { controlSize } from "../control.ts";

export const textareaContract = defineContract({
  id: "uiux.textarea",
  name: "textarea",
  version: "0.3.0",
  description:
    "Several lines of text that a person types. Takes part in forms like a native textarea.",
  guidelines: [
    "Use it when an answer may take more than one line, and an input when it can't.",
    "Name every textarea: put it in a field, or use accessibleLabel or a label element that points at its id.",
    "Set rows to about the length of the answer you expect.",
    "Act on valueCommit, when a person leaves the field, rather than on every keystroke.",
    "Set invalid while the host shows a validation message for it. The textarea doesn't set it by itself.",
  ],
  props: {
    size: controlSize(),
    accessibleLabel: prop.text({
      maxLength: 160,
      description: "Accessible name, when no field or label element names the textarea.",
    }),
    placeholder: prop.text({ maxLength: 300, description: "An example of what to type." }),
    font: prop.enum(["ui", "code"], {
      default: "ui",
      description: "Code, for text read character by character, such as JSON.",
    }),
    rows: prop.number({
      default: 3,
      min: 3,
      max: 40,
      integer: true,
      description: "How many lines it shows before it scrolls. A person can make it taller.",
    }),
    name: prop.text({ maxLength: 120, description: "The field name the value is submitted as." }),
    autoComplete: prop.text({
      maxLength: 120,
      description: "What the browser may fill in, such as 'street-address' or 'off'.",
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
  state: {
    value: state.text({ event: "valueChange", initial: "", description: "The text." }),
  },
  events: {
    valueChange: event({
      description:
        "A person edited the text, once per edit and once for a whole composition, or a form reset the textarea.",
      payload: {
        value: prop.text({ description: "The text after the edit or reset." }),
      },
    }),
    valueCommit: event({
      description: "A person left the field after an edit.",
      payload: { value: prop.text({ description: "The text the person left in the field." }) },
    }),
  },
  semantics: {
    role: "generic",
    nativeElement: "div",
    parts: {
      textarea: {
        role: "textbox",
        nativeElement: "textarea",
        label: "accessibleLabel",
        states: { invalid: "aria-invalid" },
      },
    },
    labelable: "textarea",
  },
});
