import { defineContract, prop, slot } from "@uiuxengine/core";

const area = (description: string) => slot.content({ accepts: "any", multiple: true, description });

export const barContract = defineContract({
  id: "uiux.bar",
  name: "bar",
  version: "0.1.0",
  description:
    "A row along an edge of an application or a panel, with something at its start, center and end.",
  guidelines: [
    "Use sm for a status bar, md over a panel and lg for an application's title bar.",
    "The center stays in the middle of the bar when the two sides differ. Leave it empty when nothing belongs there.",
    "Use small controls in it. Put three or more that act on one thing in a toolbar.",
    "A bar is one row, which doesn't wrap. Set truncate on a text in it. On a narrow screen, show less in it.",
  ],
  props: {
    size: prop.enum(["sm", "md", "lg"], {
      default: "md",
      description: "How high it is: a status bar, a panel's bar or a title bar.",
    }),
  },
  slots: {
    start: area("What it starts with, such as a name."),
    center: area("What is in the middle, such as a title."),
    end: area("What it ends with, such as actions."),
  },
  semantics: { role: "generic", nativeElement: "div" },
});
