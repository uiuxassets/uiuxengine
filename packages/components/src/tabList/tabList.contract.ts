import { defineContract, event, keyOf, prop, slot, state } from "@uiuxengine/core";

export const tabListContract = defineContract({
  id: "engine.tab-list",
  name: "tabList",
  version: "0.1.0",
  description:
    "The tabs that switch between panels. Arrow keys move between tabs and show each one's panel.",
  guidelines: [
    "Use tabs to switch between views of the same thing, such as the code and the events of a preview. For a choice that changes a setting, use a segmented control.",
    "Put it and its panels in a Tabs root, which holds the selected value. The panels can be anywhere inside it.",
    "Name it with accessibleLabel, or an element its aria-labelledby points at, when the tabs alone don't say what they switch.",
    "A tab list and a toolbar can share a bar. Put them side by side, never one in the other.",
  ],
  props: {
    accessibleLabel: prop.text({
      maxLength: 160,
      description: "Accessible name, when no element names the tab list.",
    }),
  },
  slots: {
    tabs: slot.content({
      accepts: ["engine.tab"],
      multiple: true,
      required: true,
      description: "The tabs, in order.",
    }),
  },
  // The Tabs root holds the value; a tab list on its own holds its own.
  state: {
    value: state.text({ event: "valueChange", description: "The selected tab's value." }),
  },
  events: {
    valueChange: event({
      description: "A person selected a tab, by pointer or by moving to it with the arrow keys.",
      payload: {
        value: prop.text({ nullable: true, description: "The selected tab's value." }),
      },
    }),
  },
  constraints: [keyOf("value", "tabs", "The value must be the value of one of the tabs.")],
  semantics: { role: "tablist", nativeElement: "div", label: "accessibleLabel" },
  specs: false,
});
