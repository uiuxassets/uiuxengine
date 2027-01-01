import { defineContract, prop, state } from "@uiuxengine/core";
import { CONTROL_SIZES } from "../control.ts";

export const segmentContract = defineContract({
  id: "uiux.segment",
  name: "segment",
  version: "0.2.0",
  description: "One choice in a segmented control.",
  guidelines: [
    "Use only inside a segmented control.",
    "Labels are one or two words, for example 'Light' or 'Dark'. Values stay the same when labels change.",
    "Disable a choice that can't be made now rather than removing it, so the control keeps its shape.",
  ],
  props: {
    value: prop.text({
      required: true,
      maxLength: 200,
      description: "Identifies the choice. The control's value is the checked segment's value.",
    }),
    label: prop.text({ required: true, maxLength: 40, description: "The text people read." }),
    disabled: prop.boolean({ default: false, description: "Shown, but can't be chosen." }),
    size: prop.enum(CONTROL_SIZES, {
      default: "md",
      setBy: "owner",
      description: "The segmented control's size.",
    }),
  },
  item: { key: "value", text: "label", disabled: "disabled" },
  // Set by the segmented control from its value.
  state: {
    checked: state.boolean({ description: "The segment the control's value names." }),
  },
  // A native radio over the segment takes the press, the focus and the arrow keys (ADR 0048).
  semantics: {
    role: "generic",
    nativeElement: "label",
    parts: {
      input: {
        role: "radio",
        nativeElement: "input",
        nativeType: "radio",
        covers: "root",
        states: { checked: "aria-checked" },
      },
    },
  },
});
