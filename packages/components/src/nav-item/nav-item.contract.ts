import { defineContract, prop, slot } from "@uiuxengine/core";

export const navItemContract = defineContract({
  id: "uiux.nav-item",
  name: "navItem",
  version: "0.1.0",
  description: "A link to one place, in a nav.",
  guidelines: [
    "Use only inside a nav or a nav group. A link anywhere else is a Link.",
    "The label is the name of the page it goes to. Long ones are cut, so keep it short.",
    "Set current on the item of the page that is shown, and on no other.",
    "In a spec, href names a destination the host registers. An unknown destination is rejected.",
  ],
  props: {
    href: prop.destination({
      required: true,
      description:
        "Where the link goes. In React, a URL. In a spec, the name of a destination the host registers.",
    }),
    label: prop.text({ required: true, maxLength: 120, description: "The name of the place." }),
    current: prop.boolean({ default: false, description: "The page that is shown." }),
    iconOnly: prop.boolean({
      default: false,
      setBy: "owner",
      description: "Whether the nav shows its items as icons.",
    }),
  },
  slots: {
    icon: slot.icon({ description: "Icon before the label." }),
  },
  semantics: { role: "link", nativeElement: "a", states: { current: "aria-current" } },
});
