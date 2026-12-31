import { defineContract, event, prop, slot, state } from "@uiuxengine/core";

export const dialogContract = defineContract({
  id: "uiux.dialog",
  name: "dialog",
  version: "0.2.0",
  description:
    "A modal dialog for a decision or a short task. The rest of the page waits until it closes.",
  guidelines: [
    "Use a dialog for a decision or a short task that needs attention now. Keep other content in the page.",
    "The title says what the dialog is for, for example 'Delete file?'. Put the details in the description.",
    "Name actions by what they do, for example 'Delete' and 'Cancel', not 'Yes' and 'No'. Put the main action last.",
    "Set dismissible to false only for a decision a person must make. One of the actions must then close it.",
  ],
  props: {
    title: prop.text({
      required: true,
      maxLength: 120,
      description: "Says what the dialog is for, and names it.",
    }),
    description: prop.text({
      maxLength: 300,
      description: "More about the decision or task, which describes the dialog.",
    }),
    size: prop.enum(["sm", "md", "lg"], { default: "md", description: "The dialog's width." }),
    dismissible: prop.boolean({
      default: true,
      description: "Escape and a close button ask to close the dialog.",
    }),
    closeLabel: prop.text({
      default: "Close",
      maxLength: 80,
      description: "The close button's accessible name.",
    }),
  },
  slots: {
    content: slot.content({
      accepts: [
        "uiux.field",
        "uiux.input",
        "uiux.textarea",
        "uiux.select",
        "uiux.checkbox",
        "uiux.menu",
        "uiux.button",
        "uiux.code-block",
        "uiux.disclosure",
      ],
      multiple: true,
      description: "What the dialog holds.",
    }),
    actions: slot.content({
      accepts: ["uiux.button"],
      multiple: true,
      description: "The actions, in reading order.",
    }),
  },
  state: {
    open: state.boolean({ event: "openChange", description: "Whether the dialog is shown." }),
  },
  events: {
    openChange: event({
      description:
        "A person asked to close the dialog with Escape or its close button, or the browser closed it.",
      payload: {
        open: prop.boolean({
          description: "Whether the dialog should be open: false when it asks to close.",
        }),
      },
    }),
  },
  // The close button is an owned Button, which keeps its own role and name (ADR 0032).
  semantics: {
    role: "dialog",
    nativeElement: "dialog",
    labelledBy: "title",
    describedBy: ["description"],
    parts: {
      title: { role: "heading", nativeElement: "h2" },
      close: { role: "button", nativeElement: "button" },
    },
  },
  // A spec can't open a dialog, and one shown from the start would take over the page (ADR 0034).
  specs: false,
});
