import { defineContract, event, prop, requireOneOf, slot, state } from "@uiuxengine/core";

export const menuContract = defineContract({
  id: "uiux.menu",
  name: "menu",
  version: "0.2.0",
  description:
    "A button that opens a list of commands. Pressing an item runs its command; a menu holds no value.",
  guidelines: [
    "Use for commands, for example 'Duplicate' or 'Archive'. Links that navigate, such as site navigation, belong in a navigation list, not a menu.",
    "The trigger's label names the group of commands, for example 'Actions'. An icon-only trigger needs an accessibleLabel.",
    "Keep menus short and flat. Put the commands people use most first.",
    "A command that needs confirmation or more input opens a dialog from itemPress. The menu has closed and focus is on its trigger by then.",
  ],
  props: {
    variant: prop.enum(["primary", "secondary", "ghost", "danger"], {
      default: "secondary",
      description: "The trigger's visual emphasis.",
    }),
    size: prop.enum(["sm", "md", "lg"], {
      default: "md",
      description: "The trigger's size within the current density.",
    }),
    label: prop.text({ maxLength: 80, description: "The trigger's visible text." }),
    accessibleLabel: prop.text({
      maxLength: 160,
      description: "The trigger's accessible name when it has no visible label.",
    }),
    disabled: prop.boolean({ default: false, description: "Prevents opening the menu." }),
  },
  slots: {
    icon: slot.icon({
      description: "The trigger's primary icon: before its label, or on its own.",
    }),
    items: slot.content({
      accepts: ["uiux.menu-item"],
      multiple: true,
      required: true,
      description: "The commands, in order.",
    }),
  },
  state: {
    open: state.boolean({ event: "openChange", description: "Whether the menu is shown." }),
  },
  events: {
    itemPress: event({
      description:
        "A person or an authorized agent pressed an enabled item. The menu then asks to close.",
      activation: true,
      payload: {
        value: prop.text({ required: true, description: "The pressed item's value." }),
      },
    }),
    openChange: event({
      description: "The menu was opened or closed.",
      payload: { open: prop.boolean({ description: "Whether the list is now shown." }) },
    }),
  },
  constraints: [
    requireOneOf(["label", "accessibleLabel"], "A menu needs a label or an accessibleLabel."),
    requireOneOf(["label", "icon"], "A menu's trigger needs a label or an icon."),
  ],
  // The trigger is an owned Button, which keeps its own role and name (ADR 0032).
  semantics: {
    role: "generic",
    nativeElement: "div",
    parts: {
      trigger: {
        role: "button",
        nativeElement: "button",
        controls: "list",
        states: { open: "aria-expanded" },
      },
      list: { role: "menu", labelledBy: "trigger" },
    },
  },
});
