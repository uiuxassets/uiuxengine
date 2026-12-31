import { defineContract, prop } from "@uiuxengine/core";

export const headingContract = defineContract({
  id: "uiux.heading",
  name: "heading",
  version: "0.1.0",
  description: "Names a screen or a part of it.",
  guidelines: [
    "Use one title for a screen, section for its parts, and group inside a section.",
    "Pick the level by what the heading names, never by its size.",
    "Say what the part is for in a few words, for example 'Notifications'.",
  ],
  props: {
    text: prop.text({ required: true, maxLength: 120, description: "What it says." }),
    level: prop.enum(["title", "section", "group"], {
      default: "section",
      description: "What it names. The host decides which heading level a title is on the page.",
    }),
  },
  // A renderer uses the element of the level the host gives it (ADR 0064).
  semantics: { role: "heading", nativeElement: "h2" },
});
