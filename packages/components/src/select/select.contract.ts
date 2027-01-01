import { defineContract, event, keyOf, prop, slot, state } from "@uiuxengine/core";
import { controlSize } from "../control.ts";

export const selectContract = defineContract({
  id: "uiux.select",
  name: "select",
  version: "0.5.0",
  description:
    "Chooses one option from a list that opens below a button. Takes part in forms like a native select.",
  guidelines: [
    "Use for choosing one of several known options. For two options, consider a switch or radio buttons.",
    "Name every select: put it in a field, or use accessibleLabel or a label element that points at its id. In a spec, a field or accessibleLabel names it.",
    "The placeholder says what to choose, for example 'Choose a region'. It isn't a label.",
    "Set invalid while the host shows a validation message for it. The select doesn't set it by itself.",
    "Keep options short. Long lists scroll; a select is not a search field.",
  ],
  props: {
    size: controlSize(),
    accessibleLabel: prop.text({
      maxLength: 160,
      description: "Accessible name, when no label element names the select.",
    }),
    placeholder: prop.text({ maxLength: 80, description: "Shown while no option is selected." }),
    name: prop.text({ maxLength: 120, description: "The field name the value is submitted as." }),
    required: prop.boolean({ default: false, description: "A form can't be submitted empty." }),
    disabled: prop.boolean({ default: false, description: "Prevents interaction." }),
    invalid: prop.boolean({
      default: false,
      description: "Marks the value as invalid, while the host shows why.",
    }),
  },
  slots: {
    options: slot.content({
      accepts: ["uiux.option"],
      multiple: true,
      required: true,
      description: "The options, in order.",
    }),
  },
  state: {
    value: state.text({ event: "valueChange", description: "The selected option's value." }),
    open: state.boolean({ event: "openChange", description: "Whether the list is shown." }),
  },
  events: {
    valueChange: event({
      description: "A person or an authorized agent chose an option, or a form reset the select.",
      payload: {
        value: prop.text({
          nullable: true,
          description: "The chosen option's value, or null when a reset leaves none chosen.",
        }),
      },
    }),
    openChange: event({
      description: "The list was opened or closed.",
      payload: { open: prop.boolean({ description: "Whether the list is now shown." }) },
    }),
  },
  constraints: [keyOf("value", "options", "The value must be the value of one of the options.")],
  // The trigger is a native button, so a disabled select is disabled natively.
  semantics: {
    role: "generic",
    nativeElement: "div",
    parts: {
      trigger: {
        role: "combobox",
        nativeElement: "button",
        label: "accessibleLabel",
        controls: "list",
        activeDescendant: "list",
        states: { open: "aria-expanded", invalid: "aria-invalid", required: "aria-required" },
      },
      list: { role: "listbox", label: "accessibleLabel" },
    },
    labelable: "trigger",
  },
});
