import { defineContract, prop, requireOneOf, slot } from "@uiuxengine/core";

export const linkButtonContract = defineContract({
  id: "engine.link-button",
  name: "linkButton",
  version: "0.1.0",
  description: "A link that looks like a Button. Renders a native link.",
  guidelines: [
    "Use a LinkButton for a call to action that goes somewhere, such as 'Get started'. Something that acts on the page is a Button.",
    "It has a Button's variants and sizes. Pick its emphasis as for a Button.",
    "A link in or beside text is a Link.",
    "Labels say where the link goes, for example 'Read the installation guide'.",
    "In a spec, href names a destination the host registers. An unknown destination is rejected.",
  ],
  props: {
    href: prop.destination({
      required: true,
      description:
        "Where the link goes. In React, a URL. In a spec, the name of a destination the host registers.",
    }),
    variant: prop.enum(["primary", "secondary", "ghost", "danger"], {
      default: "secondary",
      description: "Visual emphasis, as a Button's.",
    }),
    size: prop.enum(["sm", "md", "lg"], {
      default: "md",
      description: "Size within the current density.",
    }),
    label: prop.text({ maxLength: 80, description: "Visible text. Also the accessible name." }),
    accessibleLabel: prop.text({
      maxLength: 160,
      description:
        "Accessible name when there is no visible label, or to make the visible label more specific.",
    }),
  },
  slots: {
    leadingIcon: slot.icon({ description: "Icon before the label." }),
    trailingIcon: slot.icon({ description: "Icon after the label." }),
  },
  semantics: { role: "link", nativeElement: "a" },
  constraints: [
    requireOneOf(["label", "accessibleLabel"], "A link needs a label or an accessibleLabel."),
    requireOneOf(["label", "leadingIcon", "trailingIcon"], "A link needs a label or an icon."),
  ],
});
