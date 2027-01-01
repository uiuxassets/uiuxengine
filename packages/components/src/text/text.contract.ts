import { defineContract, prop } from "@uiuxengine/core";

export const textContract = defineContract({
  id: "uiux.text",
  name: "text",
  version: "0.2.0",
  description: "A paragraph of plain text, or one line of it.",
  guidelines: [
    "Use for what a person needs to read to decide or to go on. Help for one control goes in its field.",
    "Write one short paragraph. Use a heading to name a part, never a text on its own.",
    "Use muted for what someone can skip.",
    "Use strong for a few words. A paragraph in strong has nothing that stands out.",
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
    size: prop.enum(["sm", "md"], { default: "md", description: "Size within the density." }),
    weight: prop.enum(["regular", "strong"], {
      default: "regular",
      description: "Strong for a short text that stands out, such as a name or a status.",
    }),
    truncate: prop.boolean({
      default: false,
      description:
        "One line, as wide as what it says and cut at its end when there's less room, such as a title in a bar.",
    }),
  },
  semantics: { role: "paragraph", nativeElement: "p" },
});
