import { defineContract, prop, slot } from "@uiuxengine/core";

export const linkContract = defineContract({
  id: "engine.link",
  name: "link",
  version: "0.1.0",
  description:
    "A text link to another page or place. Renders a native link in the font of the text around it, which Figma shows as body text.",
  guidelines: [
    "A link goes somewhere and a button does something. Use a Button for an action, even one that looks like a link.",
    "Set inline for a link in a sentence or paragraph: it's underlined, takes the text's font and has no icon. Leave it off for a link on its own, such as 'View all'.",
    "A call to action that looks like a button is a LinkButton.",
    "Labels say where the link goes, for example 'Read the installation guide'.",
    "In a spec, href names a destination the host registers. An unknown destination is rejected.",
  ],
  props: {
    href: prop.destination({
      required: true,
      description:
        "Where the link goes. In React, a URL. In a spec, the name of a destination the host registers.",
    }),
    label: prop.text({
      required: true,
      maxLength: 120,
      description: "Visible text. Also the accessible name.",
    }),
    inline: prop.boolean({
      default: false,
      description: "In a sentence or paragraph: always underlined, and without an icon.",
    }),
  },
  slots: {
    trailingIcon: slot.icon({
      description: "Icon after the label, for a link on its own. An inline link doesn't show it.",
    }),
  },
  semantics: { role: "link", nativeElement: "a" },
});
