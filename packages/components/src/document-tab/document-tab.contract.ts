import { defineContract, prop, slot, state } from "@uiuxengine/core";

export const documentTabContract = defineContract({
  id: "uiux.document-tab",
  name: "documentTab",
  version: "0.1.0",
  description:
    "One open document in a document tab list: a page, a file or a record, which a person can close.",
  guidelines: [
    "Use only inside a document tab list. For the fixed views of one thing, use a tab.",
    "The label is the document's own name. Long ones are cut, so put what tells them apart first.",
    "Set preview for a document a person is only looking at, which the next one replaces. Its name is italic.",
    "Keep a preview tab when a person double-clicks it, presses Enter on it or changes the document.",
  ],
  props: {
    value: prop.text({
      required: true,
      maxLength: 2000,
      description: "Identifies the document and the panel that shows it, such as its path.",
    }),
    label: prop.text({ required: true, maxLength: 200, description: "The document's name." }),
    preview: prop.boolean({
      default: false,
      description: "The next document opened replaces this one. Its name is italic.",
    }),
  },
  slots: {
    icon: slot.icon({ description: "What kind of document it is, before the name." }),
  },
  item: { key: "value", text: "label" },
  // Set by its list from the value.
  state: {
    selected: state.boolean({ description: "The document that is shown." }),
  },
  // Not a native button: a tab's content is its name to a screen reader, so the close part is for
  // the pointer, and Delete does the same from the keyboard (ADR 0067).
  semantics: {
    role: "tab",
    nativeElement: "div",
    host: ["controls"],
    states: { selected: "aria-selected" },
  },
  specs: false,
});
