import { defineContract, prop, slot } from "@uiuxengine/core";

export const listContract = defineContract({
  id: "fixture.list",
  name: "list",
  version: "0.0.0",
  description: "A list of list items, named for assistive technology by its label.",
  props: {
    label: prop.text({ required: true }),
  },
  slots: {
    items: slot.content({ accepts: ["fixture.list-item"], multiple: true, required: true }),
  },
  semantics: { role: "listbox", nativeElement: "div", label: "label" },
});
