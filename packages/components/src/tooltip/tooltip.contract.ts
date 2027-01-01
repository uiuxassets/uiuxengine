import { defineContract, event, prop, slot, state } from "@uiuxengine/core";

export const tooltipContract = defineContract({
  id: "uiux.tooltip",
  name: "tooltip",
  version: "0.1.0",
  description: "Shows the name of a control that has only an icon, on hover and on keyboard focus.",
  guidelines: [
    "Use it on every control that shows only an icon. Its label is the control's name.",
    "Don't put in it what people need to do their task. It can't be opened on a touch screen.",
    "Keep it to a few words, without a period. Anything longer belongs in the page.",
    "Don't use it on a control that already shows its name.",
    "Set side to beside where the controls stand in a column, so the name covers none of them.",
  ],
  props: {
    label: prop.text({
      required: true,
      maxLength: 120,
      description: "The control's name, which is also its accessible name.",
    }),
    side: prop.enum(["below", "beside"], {
      default: "below",
      description:
        "Where the name shows: under the control, or after it, for controls in a column.",
    }),
  },
  slots: {
    trigger: slot.content({
      accepts: ["uiux.button", "uiux.link-button"],
      required: true,
      description: "The control it names.",
    }),
  },
  state: {
    open: state.boolean({ event: "openChange", description: "Whether the name is shown." }),
  },
  events: {
    openChange: event({
      description: "A person pointed at the control, focused it, left it or pressed Escape.",
      payload: { open: prop.boolean({ description: "Whether it should now be open." }) },
    }),
  },
  semantics: {
    role: "generic",
    nativeElement: "span",
    parts: { popup: { role: "tooltip" } },
  },
  // In a spec a control states its own name, which validation can check (ADR 0068).
  specs: false,
});
