import { defineContract, event, prop, requireOneOf, slot } from "@uiuxengine/core";

export const buttonContract = defineContract({
  id: "engine.button",
  name: "button",
  version: "0.1.0",
  description: "Triggers an action. Renders a native button.",
  guidelines: [
    "Use primary for the single most important action in a view, secondary for other actions, ghost in dense toolbars, danger for destructive actions.",
    "Labels are short verbs or verb phrases, for example 'Run analysis'.",
    "Icon-only buttons need an accessibleLabel that says what the button does.",
    "Use loading while the action runs. The button stays focusable and ignores presses.",
    "Size is local to the button. Density comes from the surrounding application, never from a prop.",
  ],
  props: {
    variant: prop.enum(["primary", "secondary", "ghost", "danger"], {
      default: "secondary",
      description: "Visual emphasis.",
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
    disabled: prop.boolean({ default: false, description: "Prevents interaction." }),
    loading: prop.boolean({ default: false, description: "Shows a spinner and ignores presses." }),
  },
  slots: {
    leadingIcon: slot.icon({ description: "Icon before the label." }),
    trailingIcon: slot.icon({ description: "Icon after the label." }),
  },
  events: {
    press: event({
      description: "The button was activated by pointer, keyboard or an authorized agent.",
    }),
  },
  // Native `disabled` states disablement. While loading, the renderer adds `aria-disabled` so the
  // button stays focusable.
  semantics: { role: "button", nativeElement: "button", states: { loading: "aria-busy" } },
  constraints: [
    requireOneOf(["label", "accessibleLabel"], "A button needs a label or an accessibleLabel."),
    requireOneOf(["label", "leadingIcon", "trailingIcon"], "A button needs a label or an icon."),
  ],
});
