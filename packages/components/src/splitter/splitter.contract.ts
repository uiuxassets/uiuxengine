import { defineContract, event, prop, state } from "@uiuxengine/core";

export const splitterContract = defineContract({
  id: "engine.splitter",
  name: "splitter",
  version: "0.1.0",
  description:
    "A separator between two panes that a person drags, or moves with the arrow keys, to resize one of them.",
  guidelines: [
    "Place it over the edge the two panes share. It's only the separator: the host lays out the panes and sizes the primary one from the value.",
    "Name it after what it resizes, for example 'Resize sidebar', with accessibleLabel or an element its aria-labelledby points at.",
    "The value is the primary pane's size. A drag changes it by the pointer's distance in CSS pixels, so keep it in pixels.",
    "Dragging isn't enough on its own (WCAG 2.5.7). Give people a way to resize with single presses, such as a menu of sizes.",
    "Set valueText when the number alone doesn't say what it is, for example '320 pixels'.",
  ],
  props: {
    orientation: prop.enum(["vertical", "horizontal"], {
      default: "vertical",
      description:
        "The separator's own direction. A vertical one stands between panes side by side.",
    }),
    primary: prop.enum(["start", "end"], {
      default: "start",
      description:
        "The pane the value sizes: the one before the separator in reading order, or the one after.",
    }),
    min: prop.number({ default: 0, description: "The primary pane's smallest size." }),
    max: prop.number({ default: 100, description: "The primary pane's largest size." }),
    step: prop.number({
      default: 1,
      min: 0,
      description: "How far an arrow key moves it. Drags round to whole steps from the minimum.",
    }),
    accessibleLabel: prop.text({
      maxLength: 160,
      description: "Accessible name, when no element names the separator.",
    }),
    valueText: prop.text({
      maxLength: 80,
      description: "The value in words, for assistive technology, such as '320 pixels'.",
    }),
  },
  state: {
    value: state.number({
      event: "valueChange",
      description: "The primary pane's size. Shown clamped to min and max, and never rewritten.",
    }),
  },
  events: {
    valueChange: event({
      description: "A person moved the separator, by keys or by dragging.",
      payload: {
        value: prop.number({ required: true, description: "The size requested." }),
      },
    }),
  },
  semantics: {
    role: "separator",
    nativeElement: "div",
    label: "accessibleLabel",
    orientation: "orientation",
    host: ["controls"],
    range: { value: "value", min: "min", max: "max", text: "valueText" },
  },
  // A separator means something only between two panes, which a spec's one root can't hold yet.
  specs: false,
});
