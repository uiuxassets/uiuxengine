import { defineContract, prop, slot } from "@uiuxengine/core";

export const panelContract = defineContract({
  id: "uiux.panel",
  name: "panel",
  version: "0.1.0",
  description:
    "One area of an application, such as a sidebar or an inspector: a surface that fills its place, with an optional bar over content that scrolls.",
  guidelines: [
    "Use it for the areas an application is divided into, side by side with a thin gap. Content in a page needs no panel around it.",
    "It fills the height it is given, and scrolls. In a container without one it is as tall as its content.",
    "Use sm padding around a nav, md around controls, and none around what reaches the edges, such as a list or a canvas.",
    "Put it in the element that says what it is, such as main or aside, or give it a role and a name.",
  ],
  props: {
    padding: prop.enum(["none", "sm", "md", "lg"], {
      default: "md",
      description: "The space around its content.",
    }),
  },
  slots: {
    bar: slot.content({
      accepts: ["uiux.bar"],
      description: "A bar that stays over the content while it scrolls.",
    }),
    content: slot.content({
      accepts: "any",
      multiple: true,
      description: "What the panel holds.",
    }),
  },
  semantics: { role: "generic", nativeElement: "div" },
});
