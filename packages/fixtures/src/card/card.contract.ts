import { defineContract, prop, slot } from "@uiuxengine/core";

export const cardContract = defineContract({
  id: "fixture.card",
  name: "card",
  version: "0.0.0",
  description: "A container with a title row, optional text and an optional divider. No axes.",
  props: {
    title: prop.text({ required: true }),
    description: prop.text(),
    meta: prop.text(),
    divided: prop.boolean({ default: false }),
    selected: prop.boolean({ default: false }),
  },
  slots: {
    icon: slot.icon(),
  },
  semantics: { role: "generic", nativeElement: "div" },
});
