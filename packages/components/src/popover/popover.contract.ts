import { defineContract, event, prop, requireOneOf, slot, state } from "@uiuxengine/core";

export const popoverContract = defineContract({
  id: "uiux.popover",
  name: "popover",
  version: "0.1.0",
  description:
    "A button that opens a small surface with any content, such as a search or a few settings. The page behind it stays usable.",
  guidelines: [
    "Use it for a short task beside the thing it is about. A list of commands is a menu, one choice from a list is a select, and a decision that must come first is a dialog.",
    "The trigger names the surface, so say what it holds, for example 'Open a page'. An icon-only trigger needs an accessibleLabel.",
    "Opening it focuses its first control. Put the one people need first at the top.",
    "Set align to end where the trigger stands at the end of a bar, so the surface opens over the page and not against the window's edge.",
    "Close it when the task is done. Escape, a click outside and moving focus away close it too.",
    "Don't put anything in it that is lost when it closes.",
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
    align: prop.enum(["start", "end"], {
      default: "start",
      description: "The edge of the trigger that the surface lines up with.",
    }),
    disabled: prop.boolean({ default: false, description: "Prevents opening the popover." }),
  },
  slots: {
    icon: slot.icon({
      description: "The trigger's primary icon: before its label, or on its own.",
    }),
    content: slot.content({
      accepts: "any",
      multiple: true,
      required: true,
      description: "What the surface holds.",
    }),
  },
  state: {
    open: state.boolean({ event: "openChange", description: "Whether the surface is shown." }),
  },
  events: {
    openChange: event({
      description: "The popover was opened or closed.",
      payload: { open: prop.boolean({ description: "Whether the surface is now shown." }) },
    }),
  },
  constraints: [
    requireOneOf(["label", "accessibleLabel"], "A popover needs a label or an accessibleLabel."),
    requireOneOf(["label", "icon"], "A popover's trigger needs a label or an icon."),
  ],
  // The trigger is an owned Button, which keeps its own role and name (ADR 0032).
  semantics: {
    role: "generic",
    nativeElement: "div",
    parts: {
      trigger: {
        role: "button",
        nativeElement: "button",
        controls: "surface",
        states: { open: "aria-expanded" },
      },
      surface: { role: "dialog", labelledBy: "trigger" },
    },
  },
  specs: false,
});
