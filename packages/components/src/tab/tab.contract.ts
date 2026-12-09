import { defineContract, prop, state } from "@uiuxengine/core";

export const tabContract = defineContract({
  id: "engine.tab",
  name: "tab",
  version: "0.1.0",
  description: "One tab in a tab list, which shows the panel with the same value.",
  guidelines: [
    "Use only inside a tab list.",
    "Labels are one or two words, for example 'Events'. Values match the panel the tab shows and stay the same when labels change.",
    "Disable a tab whose panel has nothing to show yet, rather than removing it.",
  ],
  props: {
    value: prop.text({
      required: true,
      maxLength: 200,
      description: "Identifies the tab and the panel it shows.",
    }),
    label: prop.text({ required: true, maxLength: 40, description: "The text people read." }),
    disabled: prop.boolean({
      default: false,
      description: "Shown, but can't be selected or focused.",
    }),
  },
  item: { key: "value", text: "label", disabled: "disabled" },
  // Set by its tabs from their value.
  state: {
    selected: state.boolean({ description: "The tab whose panel is shown." }),
  },
  semantics: {
    role: "tab",
    nativeElement: "button",
    host: ["controls"],
    states: { selected: "aria-selected" },
  },
  // Tabs place their panels anywhere, which a spec's one root can't do yet (ADR 0048).
  specs: false,
});
