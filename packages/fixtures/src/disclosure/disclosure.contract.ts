import { defineContract, event, prop, state } from "@uiuxengine/core";

export const disclosureContract = defineContract({
  id: "fixture.disclosure",
  name: "disclosure",
  version: "0.0.0",
  description: "A button that shows a panel of text next to it, above the page.",
  props: {
    label: prop.text({ required: true }),
    detail: prop.text({ required: true }),
  },
  state: {
    open: state.boolean({ event: "openChange" }),
  },
  events: {
    openChange: event({ payload: { open: prop.boolean() } }),
  },
  semantics: {
    role: "generic",
    nativeElement: "div",
    parts: {
      trigger: {
        role: "button",
        nativeElement: "button",
        states: { open: "aria-expanded" },
        controls: "panel",
      },
      panel: { role: "group", labelledBy: "trigger" },
    },
  },
});
