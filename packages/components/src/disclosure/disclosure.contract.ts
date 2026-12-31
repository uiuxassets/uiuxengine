import { defineContract, event, prop, slot, state } from "@uiuxengine/core";

export const disclosureContract = defineContract({
  id: "uiux.disclosure",
  name: "disclosure",
  version: "0.1.0",
  description: "A label that shows and hides the content under it, in the page.",
  guidelines: [
    "Use it for content most people don't need, such as advanced settings. Show what everyone needs.",
    "The label says what is inside, for example 'Advanced settings', not 'Show more'.",
    "Don't hide an error in a closed disclosure. Open it when something inside needs attention.",
    "Use tabs to choose one of several views, and a dialog for a task that needs attention now.",
  ],
  props: {
    label: prop.text({ required: true, maxLength: 120, description: "Says what is inside." }),
  },
  slots: {
    content: slot.content({
      accepts: [
        "uiux.field",
        "uiux.input",
        "uiux.textarea",
        "uiux.select",
        "uiux.checkbox",
        "uiux.segmented-control",
        "uiux.menu",
        "uiux.button",
        "uiux.link",
        "uiux.link-button",
        "uiux.badge",
        "uiux.code-block",
      ],
      multiple: true,
      description: "What it shows while open.",
    }),
  },
  state: {
    open: state.boolean({ event: "openChange", description: "Whether the content is shown." }),
  },
  events: {
    openChange: event({
      description:
        "A person opened or closed it, or the browser opened it to show text it found inside.",
      payload: { open: prop.boolean({ description: "Whether it should now be open." }) },
    }),
  },
  semantics: {
    role: "group",
    nativeElement: "details",
    parts: {
      trigger: {
        role: "button",
        nativeElement: "summary",
        states: { open: "aria-expanded" },
      },
    },
  },
});
