import { defineContract, prop, slot } from "@uiuxengine/core";

export const emptyStateContract = defineContract({
  id: "engine.empty-state",
  name: "emptyState",
  version: "0.1.1",
  description: "Says that a view has nothing to show yet, and offers the action that fills it.",
  guidelines: [
    "Use it in place of a list, table or result that is empty, not for errors or loading.",
    "The title says what is missing, for example 'No reports yet'. The description says why, or what to do next.",
    "Offer at most one action: the one that fills the view, as a primary button.",
    "Use size sm inside panels, table cells and sidebars, and md for a whole page or view.",
  ],
  props: {
    size: prop.enum(["sm", "md"], {
      default: "md",
      description: "sm for panels and other small areas, md for a whole view.",
    }),
    title: prop.text({ required: true, maxLength: 60, description: "What is missing." }),
    description: prop.text({
      maxLength: 240,
      description: "Why the view is empty or what to do next. Wraps to the block's width.",
    }),
  },
  slots: {
    icon: slot.icon({ description: "An icon for what is missing." }),
    action: slot.content({
      accepts: ["engine.button"],
      description: "The action that fills the view.",
    }),
  },
  semantics: { role: "generic", nativeElement: "div" },
});
