import { defineContract, prop, slot } from "@uiuxengine/core";

export const stackContract = defineContract({
  id: "uiux.stack",
  name: "stack",
  version: "0.1.0",
  description: "Lays out any components in a column or a row, with even space between them.",
  guidelines: [
    "Use a column for a form or a screen, and a row for actions or short controls that belong together.",
    "Use sm between things that belong together, md between fields, and lg between the parts of a screen.",
    "Align a row of fields to the start, so their labels and controls line up when one has a description and another doesn't.",
    "A row wraps when it runs out of room, so it needs no other layout for a narrow screen.",
    "Use as few as the layout needs. A stack in a stack in a stack is often one column with headings.",
  ],
  props: {
    direction: prop.enum(["vertical", "horizontal"], {
      default: "vertical",
      description: "A column, or a row in reading order that wraps.",
    }),
    gap: prop.enum(["sm", "md", "lg"], {
      default: "md",
      description: "The space between items, and between rows.",
    }),
    align: prop.enum(["start", "center", "end"], {
      default: "start",
      description: "Where items sit across the direction.",
    }),
    justify: prop.enum(["start", "end", "space-between"], {
      default: "start",
      description: "Where items sit along the direction, when they leave room.",
    }),
  },
  slots: {
    items: slot.content({
      accepts: "any",
      multiple: true,
      required: true,
      description: "What it lays out, in order.",
    }),
  },
  semantics: { role: "generic", nativeElement: "div" },
});
