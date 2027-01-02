import type { SpecNode } from "@uiuxengine/core";

/** How the components go together on a screen, which no single contract can say. Pure data. */
export interface ScreenGuide {
  guidelines: readonly string[];
  examples: readonly { title: string; spec: readonly SpecNode[] }[];
}

const figure = (label: string, value: string, detail: string): SpecNode => ({
  component: "stack",
  props: { gap: "sm" },
  slots: {
    items: [
      { component: "text", props: { text: label, tone: "muted", size: "sm" } },
      { component: "heading", props: { text: value } },
      { component: "text", props: { text: detail, tone: "muted", size: "sm" } },
    ],
  },
});

const row = (name: string, detail: string, status: string, action: string): SpecNode => ({
  component: "stack",
  props: { direction: "horizontal", align: "center" },
  slots: {
    items: [
      {
        component: "stack",
        props: { gap: "sm" },
        slots: {
          items: [
            { component: "text", props: { text: name, weight: "strong" } },
            { component: "text", props: { text: detail, tone: "muted", size: "sm" } },
          ],
        },
      },
      { component: "badge", props: { label: status } },
      {
        component: "button",
        props: { label: action, size: "sm", accessibleLabel: `${action}: ${name}` },
      },
    ],
  },
});

/** A screen's parts, apart from each other as the guidelines say. */
const screen = (...items: SpecNode[]): readonly SpecNode[] => [
  { component: "stack", props: { gap: "lg" }, slots: { items } },
];

const list: readonly SpecNode[] = screen(
  {
    component: "bar",
    props: { size: "lg" },
    slots: {
      start: [{ component: "heading", props: { text: "Repairs", level: "title" } }],
      end: [
        {
          component: "button",
          props: { label: "New repair", variant: "primary" },
          slots: { icon: { type: "icon", id: "plus" } },
        },
      ],
    },
  },
  {
    component: "stack",
    props: { direction: "horizontal" },
    slots: {
      items: [
        figure("Ready to collect", "4 bikes", "2 since yesterday"),
        figure("Waiting for parts", "3 bikes", "Brake pads come on Friday"),
        figure("Free this week", "5 hours", "Most of it on Thursday"),
      ],
    },
  },
  {
    component: "panel",
    slots: {
      bar: {
        component: "bar",
        slots: {
          start: [
            { component: "text", props: { text: "Due today", weight: "strong", truncate: true } },
          ],
          end: [
            {
              component: "segmented-control",
              props: { accessibleLabel: "Repairs to show", size: "sm" },
              slots: {
                segments: [
                  { component: "segment", props: { value: "all", label: "All" } },
                  { component: "segment", props: { value: "mine", label: "Mine" } },
                ],
              },
              state: { value: "all" },
            },
          ],
        },
      },
      content: [
        {
          component: "stack",
          slots: {
            items: [
              row("City bike, Mira O.", "New chain, by 11:00", "Late", "Open"),
              row("Cargo bike, Tobi A.", "Flat tire, by 15:30", "Started", "Open"),
            ],
          },
        },
      ],
    },
  },
);

const form: readonly SpecNode[] = screen(
  {
    component: "bar",
    props: { size: "lg" },
    slots: { start: [{ component: "heading", props: { text: "New repair", level: "title" } }] },
  },
  {
    component: "panel",
    slots: {
      content: [
        {
          component: "stack",
          slots: {
            items: [
              {
                component: "field",
                props: { label: "What is wrong", description: "In the customer's own words." },
                slots: { control: { component: "textarea" } },
              },
              {
                component: "stack",
                props: { direction: "horizontal", align: "start" },
                slots: {
                  items: [
                    {
                      component: "field",
                      props: { label: "Ready by" },
                      slots: {
                        control: { component: "input", props: { placeholder: "Friday, 15:00" } },
                      },
                    },
                    {
                      component: "field",
                      props: { label: "Phone", description: "For a message when it is ready." },
                      slots: { control: { component: "input", props: { type: "tel" } } },
                    },
                  ],
                },
              },
              {
                component: "stack",
                props: { direction: "horizontal", justify: "end" },
                slots: {
                  items: [
                    { component: "button", props: { label: "Cancel", variant: "ghost" } },
                    { component: "button", props: { label: "Add repair", variant: "primary" } },
                  ],
                },
              },
            ],
          },
        },
      ],
    },
  },
);

/**
 * What an agent reads before it writes a whole screen (ADR 0072). The examples hold no events, as
 * an event can name only what a host registered.
 */
export const screenGuide: ScreenGuide = {
  guidelines: [
    "Start with what a person has to decide or do on the screen, and put it first.",
    "Use one primary button and one title heading. Name the other parts with a section heading, or with a panel's bar.",
    "Begin with a bar: the title at its start, the main action at its end.",
    "When numbers matter, show two to four key figures in a row under the bar: a muted label, the value as a heading, and what it means in muted text.",
    "Put a list or a form in a panel. Give the panel a bar with its name, and a filter, a count or an action at its end.",
    "A panel puts no space between the parts of its content. Give it one stack that holds them all.",
    "Put two panels side by side in a horizontal stack when a person uses them together, such as a list and the details of what is chosen. They share the width equally.",
    "Make a list's row a horizontal stack with align center: a stack with a strong name over a muted detail, then a badge or one small button. Build every row the same way.",
    "A text in a row takes an equal share of its width and doesn't line up at its end. Show an amount in a badge or in the line under the name.",
    "In a form, ask for what matters most first, and put short fields side by side.",
    "Put the whole screen in one stack with gap lg, and keep what belongs together at sm.",
    "Say each thing once. Use the same words and numbers for it wherever it returns, and make totals add up.",
  ],
  examples: [
    { title: "A list to work through", spec: list },
    { title: "A form", spec: form },
  ],
};
