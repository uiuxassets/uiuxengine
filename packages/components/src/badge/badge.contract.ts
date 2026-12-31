import { defineContract, prop } from "@uiuxengine/core";

export const badgeContract = defineContract({
  id: "uiux.badge",
  name: "badge",
  version: "0.1.0",
  description: "A short word next to something that says what kind it is, such as Pro or Draft.",
  guidelines: [
    "Use one or two words. A sentence belongs in the text around it.",
    "It isn't a control: use a button or a link for something a person can press.",
    "Put it next to what it describes, so that it's read together with it.",
  ],
  props: {
    label: prop.text({ required: true, maxLength: 40, description: "The word it shows." }),
  },
  semantics: { role: "generic", nativeElement: "span" },
});
