import { defineContract, event, prop, slot, state } from "@uiuxengine/core";

export const navGroupContract = defineContract({
  id: "uiux.nav-group",
  name: "navGroup",
  version: "0.1.0",
  description: "A named group of links in a nav, which a person can close. It starts open.",
  guidelines: [
    "Use it when a nav has more links than people can scan at once.",
    "The label names what the links have in common. It isn't a link: put the group's own page first in it, such as 'Overview'.",
    "A group holds links, not other groups. Places that nest deeper need a tree.",
    "Close the groups people need less, and keep the one with the current page open.",
  ],
  props: {
    label: prop.text({ required: true, maxLength: 120, description: "What the links share." }),
  },
  slots: {
    items: slot.content({
      accepts: ["uiux.nav-item"],
      multiple: true,
      required: true,
      description: "The links in it, in order.",
    }),
  },
  state: {
    open: state.boolean({
      event: "openChange",
      initial: true,
      description: "Whether its links are shown.",
    }),
  },
  events: {
    openChange: event({
      description:
        "A person opened or closed it, or the browser opened it to show text it found inside.",
      payload: { open: prop.boolean({ description: "Whether it should now be open." }) },
    }),
  },
  semantics: {
    role: "group",
    nativeElement: "details",
    parts: {
      trigger: { role: "button", nativeElement: "summary", states: { open: "aria-expanded" } },
    },
  },
});
