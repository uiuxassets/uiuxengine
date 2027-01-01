import { defineContract, prop, slot } from "@uiuxengine/core";

export const linkContract = defineContract({
  id: "uiux.link",
  name: "link",
  version: "0.3.0",
  description:
    "A text link to another page or place. Renders a native link, in body text on its own and in the font of its sentence when it's inline.",
  guidelines: [
    "A link goes somewhere and a button does something. Use a Button for an action, even one that looks like a link.",
    "Set inline for a link in a sentence or paragraph: it's underlined, takes the text's font and has no icon. Leave it off for a link on its own, such as 'View all'.",
    "Use the muted tone where many links stand together and none is the point, such as a footer.",
    "A link on its own is as high as its text. Leave at least 24 px from the middle of one to the next, the WCAG 2.2 target size.",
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
    tone: prop.enum(["accent", "muted"], {
      default: "accent",
      description: "The link color, or muted text that turns to the default text color on hover.",
    }),
    size: prop.enum(["sm", "md"], {
      default: "md",
      description: "The body text size of a link on its own. An inline link keeps its sentence's.",
    }),
    inline: prop.boolean({
      default: false,
      description: "In a sentence or paragraph: always underlined, and without an icon.",
    }),
  },
  slots: {
    iconEnd: slot.icon({
      description: "Icon after the text, for a link on its own. An inline link doesn't show it.",
    }),
  },
  semantics: { role: "link", nativeElement: "a" },
});
