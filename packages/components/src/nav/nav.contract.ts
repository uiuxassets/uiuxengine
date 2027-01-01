import { defineContract, prop, slot } from "@uiuxengine/core";

export const navContract = defineContract({
  id: "uiux.nav",
  name: "nav",
  version: "0.1.0",
  description: "The places in an application or a site, as a column of links that can be grouped.",
  guidelines: [
    "Use it for moving between pages. For commands use a menu, and for views of one thing use tabs.",
    "Name it with accessibleLabel, such as 'Main', so it's told from other navigation on the page.",
    "Mark the page that is shown with the item's current, and open the groups it's in.",
    "Give all the items beside each other an icon, or none of them.",
  ],
  props: {
    accessibleLabel: prop.text({
      maxLength: 160,
      description: "Accessible name, when no element names the navigation.",
    }),
  },
  slots: {
    items: slot.content({
      accepts: ["uiux.nav-item", "uiux.nav-group"],
      multiple: true,
      required: true,
      description: "The links and groups of links, in order.",
    }),
  },
  semantics: { role: "navigation", nativeElement: "nav", label: "accessibleLabel" },
});
