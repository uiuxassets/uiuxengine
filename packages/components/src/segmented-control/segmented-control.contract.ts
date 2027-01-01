import { defineContract, event, keyOf, prop, slot, state } from "@uiuxengine/core";
import { controlSize } from "../control.ts";

export const segmentedControlContract = defineContract({
  id: "uiux.segmented-control",
  name: "segmentedControl",
  version: "0.2.0",
  description:
    "Chooses one of a few options, all shown side by side. Takes part in forms like native radio buttons.",
  guidelines: [
    "Use for two to five short options that change something at once, such as the color mode. For more, or longer, options use a select.",
    "Name every segmented control with accessibleLabel or an element its aria-labelledby points at, for example a visible 'Color mode'.",
    "The arrow keys move the choice, as with native radio buttons, so each browser wraps and follows the reading direction as its own radio buttons do.",
    "Don't put one in a toolbar: both use the arrow keys.",
  ],
  props: {
    size: controlSize(),
    accessibleLabel: prop.text({
      maxLength: 160,
      description: "Accessible name, when no element names the control.",
    }),
    name: prop.text({ maxLength: 120, description: "The field name the value is submitted as." }),
    required: prop.boolean({
      default: false,
      description: "A form can't be submitted until one is chosen.",
    }),
    disabled: prop.boolean({ default: false, description: "Prevents interaction." }),
  },
  slots: {
    segments: slot.content({
      accepts: ["uiux.segment"],
      multiple: true,
      required: true,
      description: "The choices, in order.",
    }),
  },
  state: {
    value: state.text({ event: "valueChange", description: "The checked segment's value." }),
  },
  events: {
    valueChange: event({
      description: "A person or an authorized agent chose a segment, or a form reset the control.",
      payload: {
        value: prop.text({
          nullable: true,
          description: "The chosen segment's value, or null when a reset leaves none chosen.",
        }),
      },
    }),
  },
  constraints: [keyOf("value", "segments", "The value must be the value of one of the segments.")],
  semantics: {
    role: "radiogroup",
    nativeElement: "div",
    label: "accessibleLabel",
    states: { required: "aria-required" },
  },
});
