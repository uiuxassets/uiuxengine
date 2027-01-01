import { defineContract, event, prop, state } from "@uiuxengine/core";
import { controlSize } from "../control.ts";

export const searchFieldContract = defineContract({
  id: "uiux.search-field",
  name: "searchField",
  version: "0.1.0",
  description:
    "A field that finds things as a person types. In a Search root, arrow keys go through the results of its search list while focus stays in the field.",
  guidelines: [
    "Name it with accessibleLabel, or a label element that points at its id. The placeholder says what can be found, such as 'Search components'.",
    "Put it and its search list in a Search root, which holds the text. They can stand anywhere inside it.",
    "Show results as a person types. The host decides what matches, and in which order.",
    "Enter opens the active result, which is the best one until a person moves. Escape clears the text.",
    "To filter a table or a list that is already shown, use it on its own and act on valueChange.",
  ],
  props: {
    size: controlSize(),
    accessibleLabel: prop.text({
      maxLength: 160,
      description: "Accessible name, when no label element names the field.",
    }),
    placeholder: prop.text({ maxLength: 120, description: "What can be found." }),
    clearLabel: prop.text({
      default: "Clear",
      maxLength: 80,
      description: "The clear button's accessible name.",
    }),
    disabled: prop.boolean({ default: false, description: "Prevents typing." }),
  },
  slots: {},
  // The Search root holds the text; a field on its own holds its own.
  state: {
    value: state.text({ event: "valueChange", initial: "", description: "The text." }),
    filled: state.boolean({ description: "Whether there is text, which can then be cleared." }),
  },
  events: {
    valueChange: event({
      description: "A person changed the text, or cleared it.",
      payload: { value: prop.text({ description: "The text." }) },
    }),
  },
  // With a list, the input is a combobox that controls it, which the Search root relates.
  semantics: {
    role: "generic",
    nativeElement: "div",
    parts: {
      input: { role: "searchbox", nativeElement: "input", label: "accessibleLabel" },
      clear: { role: "button", nativeElement: "button", label: "clearLabel" },
    },
  },
  specs: false,
});
