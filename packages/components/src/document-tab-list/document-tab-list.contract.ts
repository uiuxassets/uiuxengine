import { defineContract, event, keyOf, prop, slot, state } from "@uiuxengine/core";

const tab = { value: prop.text({ description: "The document's value." }) };

export const documentTabListContract = defineContract({
  id: "uiux.document-tab-list",
  name: "documentTabList",
  version: "0.1.0",
  description:
    "The documents a person has open, as tabs they can close. Arrow keys move between them and show each one, and Delete closes the one in focus.",
  guidelines: [
    "Use it over the main area of an application, where people open pages, files or records and go between them. For the fixed views of one thing, use a tab list.",
    "Put it and its tab panels in a Tabs root, which holds the value. A panel keeps its state while another is shown.",
    "Show a document that is open already rather than opening it twice.",
    "Keep at most one preview tab. Opening a document replaces it, and a kept one stays.",
    "When the last tab closes, show something: a start page, or an empty state that says how to open a document.",
    "Name it with accessibleLabel, such as 'Open pages'.",
    "Put what opens another document in action, as an icon with a name: a button, or a popover with a search.",
  ],
  props: {
    accessibleLabel: prop.text({
      maxLength: 160,
      description: "Accessible name, when no element names the list.",
    }),
  },
  slots: {
    tabs: slot.content({
      accepts: ["uiux.document-tab"],
      multiple: true,
      description: "The open documents, in order.",
    }),
    action: slot.content({
      accepts: ["uiux.button", "uiux.tooltip", "uiux.menu", "uiux.popover"],
      description: "What opens another document. It follows the last tab, and stays in view.",
    }),
  },
  // The Tabs root holds the value; a list on its own holds its own.
  state: {
    value: state.text({ event: "valueChange", description: "The shown document's value." }),
  },
  events: {
    valueChange: event({
      description: "A person went to a document, or closed the one that was shown.",
      payload: {
        value: prop.text({ nullable: true, description: "The shown document's value." }),
      },
    }),
    tabClose: event({
      description:
        "A person closes a document, with its close button, a middle click or Delete. The host removes the tab.",
      payload: tab,
    }),
    tabKeep: event({
      description:
        "A person keeps a preview tab, by double-clicking it or pressing Enter on it. The host turns preview off.",
      payload: tab,
    }),
  },
  constraints: [keyOf("value", "tabs", "The value must be the value of one of the tabs.")],
  // A tab list may contain tabs only, so the action is beside it.
  semantics: {
    role: "generic",
    nativeElement: "div",
    parts: { list: { role: "tablist", label: "accessibleLabel" } },
  },
  specs: false,
});
