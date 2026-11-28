import { defineContract, prop, slot } from "@uiuxengine/core";

export const cardContract = defineContract({
  id: "fixture.card",
  name: "card",
  version: "0.0.0",
  description:
    "A container with a title row, optional text, a list, a divider and an action. No axes.",
  props: {
    title: prop.text({ required: true }),
    description: prop.text(),
    meta: prop.text(),
    actionLabel: prop.text({ maxLength: 80 }),
    divided: prop.boolean({ default: false }),
    selected: prop.boolean({ default: false }),
  },
  slots: {
    icon: slot.icon(),
    content: slot.content({ accepts: ["fixture.list"] }),
  },
  semantics: { role: "generic", nativeElement: "div" },
});
