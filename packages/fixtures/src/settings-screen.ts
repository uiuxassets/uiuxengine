import type { SpecAction, SpecNode } from "@uiuxengine/core";

/**
 * A screen as an agent writes one, and the test of Milestone 11 (ADR 0063): headings, several
 * fields, a submit that reads two of them, and a Button that opens a Dialog.
 */
export const settingsScreen: SpecNode = {
  component: "stack",
  props: { gap: "lg" },
  shared: { email: "ada@example.com", plan: "team", confirming: false },
  slots: {
    items: [
      {
        component: "stack",
        props: { gap: "sm" },
        slots: {
          items: [
            { component: "heading", props: { text: "Account", level: "title" } },
            {
              component: "text",
              props: { text: "Where we write to you, and what you pay for.", tone: "muted" },
            },
          ],
        },
      },
      {
        component: "stack",
        props: { direction: "horizontal" },
        slots: {
          items: [
            {
              component: "field",
              props: { label: "Email" },
              slots: {
                control: {
                  component: "input",
                  props: { type: "email" },
                  state: { value: { shared: "email" } },
                },
              },
            },
            {
              component: "field",
              props: { label: "Plan" },
              slots: {
                control: {
                  component: "select",
                  state: { value: { shared: "plan" } },
                  slots: {
                    options: [
                      { component: "option", props: { value: "solo", label: "Solo" } },
                      { component: "option", props: { value: "team", label: "Team" } },
                    ],
                  },
                },
              },
            },
          ],
        },
      },
      {
        component: "stack",
        props: { direction: "horizontal", gap: "sm" },
        slots: {
          items: [
            {
              component: "button",
              props: { label: "Save", variant: "primary" },
              events: {
                press: {
                  action: "settings.save",
                  payload: { email: { shared: "email" }, plan: { shared: "plan" } },
                },
              },
            },
            {
              component: "button",
              props: { label: "Close account", variant: "danger" },
              events: { press: { set: { confirming: true } } },
            },
          ],
        },
      },
      {
        component: "dialog",
        props: { title: "Close your account?", description: "You can open it again for 30 days." },
        state: { open: { shared: "confirming" } },
        slots: {
          actions: [
            {
              component: "button",
              props: { label: "Keep it" },
              events: { press: { set: { confirming: false } } },
            },
            {
              component: "button",
              props: { label: "Request closure", variant: "danger" },
              events: { press: { action: "account.requestClose", set: { confirming: false } } },
            },
          ],
        },
      },
    ],
  },
};

/** The actions the screen binds, as its host registers them. */
export const settingsActions = {
  "settings.save": {
    allowAgent: true,
    payload: { email: { kind: "text" }, plan: { kind: "text", nullable: true } },
  },
  "account.requestClose": { allowAgent: true },
} as const satisfies Readonly<Record<string, SpecAction>>;
