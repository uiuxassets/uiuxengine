import { defineContract, prop, slot } from "@uiuxengine/core";

export const badgeContract = defineContract({
  id: "fixture.badge",
  name: "badge",
  version: "0.0.0",
  description: "A non-interactive status label.",
  props: {
    tone: prop.enum(["neutral", "accent", "danger"], { default: "neutral" }),
    label: prop.text({ required: true, maxLength: 40 }),
    selected: prop.boolean({ default: false }),
  },
  slots: {
    icon: slot.icon(),
  },
  semantics: { role: "generic", nativeElement: "span" },
});
