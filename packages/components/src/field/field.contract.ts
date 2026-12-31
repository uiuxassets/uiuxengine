import { defineContract, prop, slot } from "@uiuxengine/core";

export const fieldContract = defineContract({
  id: "uiux.field",
  name: "field",
  version: "0.2.0",
  description:
    "Gives one control a visible label, a description and an error message, and relates them to it.",
  guidelines: [
    "Use a field for every input, textarea or select that has a visible label, and for a checkbox that needs a description or an error.",
    "Keep the label short. Put instructions and formats in the description.",
    "Set invalid and error together while the host shows why the value is wrong. Say how to fix it.",
  ],
  props: {
    label: prop.text({ required: true, maxLength: 120, description: "Names the control." }),
    description: prop.text({ maxLength: 300, description: "Help shown under the control." }),
    error: prop.text({
      maxLength: 300,
      description: "Why the value is wrong, shown while invalid.",
    }),
    invalid: prop.boolean({
      default: false,
      description: "Marks the control as invalid and shows the error.",
    }),
  },
  slots: {
    control: slot.content({
      accepts: ["uiux.input", "uiux.textarea", "uiux.select", "uiux.checkbox"],
      required: true,
      description: "The control the field names.",
    }),
  },
  semantics: {
    role: "generic",
    nativeElement: "div",
    parts: {
      label: { role: "generic", nativeElement: "label" },
    },
    slots: {
      control: {
        labelledBy: "label",
        describedBy: ["description", "error"],
        states: { invalid: "aria-invalid" },
      },
    },
  },
});
