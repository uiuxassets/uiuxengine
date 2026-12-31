import { defineContract, prop } from "@uiuxengine/core";

export const textContract = defineContract({
  id: "uiux.text",
  name: "text",
  version: "0.1.0",
  description: "A paragraph of plain text.",
  guidelines: [
    "Use for what a person needs to read to decide or to go on. Help for one control goes in its field.",
    "Write one short paragraph. Use a heading to name a part, never a text on its own.",
    "Use muted for what someone can skip.",
  ],
  props: {
    text: prop.text({
      required: true,
      maxLength: 2000,
      description: "What it says, without markup or line breaks.",
    }),
    tone: prop.enum(["default", "muted"], {
      default: "default",
      description: "How much it stands out.",
    }),
  },
  semantics: { role: "paragraph", nativeElement: "p" },
});
