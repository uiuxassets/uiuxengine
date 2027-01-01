import { defineContract, event, prop, slot } from "@uiuxengine/core";

export const searchListContract = defineContract({
  id: "uiux.search-list",
  name: "searchList",
  version: "0.1.0",
  description:
    "The results of a search, best first, with a text for when there are none. It scrolls in the height it is given.",
  guidelines: [
    "Put it in a Search root with its search field, whose arrow keys move through it.",
    "Show the best result first. It is the one Enter opens until a person moves.",
    "Show a limited number, and let people type more rather than scroll far.",
    "Name it with accessibleLabel, such as 'Results'.",
    "Set emptyText to what was searched when nothing matches, such as 'No pages match'.",
  ],
  props: {
    accessibleLabel: prop.text({
      default: "Results",
      maxLength: 160,
      description: "The list's accessible name.",
    }),
    emptyText: prop.text({
      default: "No results",
      maxLength: 160,
      description: "Shown, and announced, when there are no items.",
    }),
  },
  slots: {
    items: slot.content({
      accepts: ["uiux.search-item"],
      multiple: true,
      description: "The results, best first.",
    }),
  },
  events: {
    itemPress: event({
      description:
        "A person chose a result, with a click or Enter. A result that is a link then opens, unless it opens in a new tab, which isn't reported.",
      activation: true,
      payload: { value: prop.text({ required: true, description: "The result's value." }) },
    }),
  },
  // A listbox may contain options only, so the text for no results is beside it.
  semantics: {
    role: "generic",
    nativeElement: "div",
    parts: {
      items: { role: "listbox", label: "accessibleLabel" },
      status: { role: "status" },
    },
  },
  specs: false,
});
