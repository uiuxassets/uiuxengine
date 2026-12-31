import { prop, type SpecAction, type SpecNode } from "@uiuxengine/core";

/** A screen the playground starts from: what a person would ask an agent for, and its answer. */
export interface Screen {
  name: string;
  title: string;
  request: string;
  spec: SpecNode;
}

const heading = (text: string, description: string): SpecNode => ({
  component: "stack",
  props: { gap: "sm" },
  slots: {
    items: [
      { component: "heading", props: { text, level: "title" } },
      { component: "text", props: { text: description, tone: "muted" } },
    ],
  },
});

const option = (value: string, label: string): SpecNode => ({
  component: "option",
  props: { value, label },
});

const checkbox = (label: string, shared: string): SpecNode => ({
  component: "checkbox",
  props: { label },
  state: { checked: { shared } },
});

export const screens: readonly Screen[] = [
  {
    name: "settings",
    title: "Account settings",
    request:
      "Account settings with an email address and a plan, a button that saves both, and one that asks for confirmation before it requests closing the account.",
    spec: {
      component: "stack",
      props: { gap: "lg" },
      shared: { email: "ada@example.com", plan: "team", closing: false },
      slots: {
        items: [
          heading("Account", "Where we write to you, and what you pay for."),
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
                      slots: { options: [option("solo", "Solo"), option("team", "Team")] },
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
                  events: { press: { set: { closing: true } } },
                },
              ],
            },
          },
          {
            component: "dialog",
            props: {
              title: "Close your account?",
              description: "You can open it again for 30 days.",
            },
            state: { open: { shared: "closing" } },
            slots: {
              actions: [
                {
                  component: "button",
                  props: { label: "Keep it" },
                  events: { press: { set: { closing: false } } },
                },
                {
                  component: "button",
                  props: { label: "Request closure", variant: "danger" },
                  events: { press: { action: "account.requestClose", set: { closing: false } } },
                },
              ],
            },
          },
        ],
      },
    },
  },
  {
    name: "invite",
    title: "Invite a teammate",
    request:
      "A team section with a button that opens a dialog, where a person enters a teammate's email address, chooses a role and sends the invitation.",
    spec: {
      component: "stack",
      props: { gap: "lg" },
      shared: { inviting: false, email: "", role: "member" },
      slots: {
        items: [
          heading("Team", "Teammates see every report and can add their own."),
          {
            component: "button",
            props: { label: "Invite a teammate", variant: "primary" },
            slots: { icon: { type: "icon", id: "plus" } },
            events: { press: { set: { inviting: true } } },
          },
          {
            component: "dialog",
            props: { title: "Invite a teammate" },
            state: { open: { shared: "inviting" } },
            slots: {
              content: [
                {
                  component: "stack",
                  slots: {
                    items: [
                      {
                        component: "field",
                        props: { label: "Email", description: "The invitation goes here." },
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
                        props: { label: "Role" },
                        slots: {
                          control: {
                            component: "select",
                            state: { value: { shared: "role" } },
                            slots: {
                              options: [option("member", "Member"), option("admin", "Admin")],
                            },
                          },
                        },
                      },
                    ],
                  },
                },
              ],
              actions: [
                {
                  component: "button",
                  props: { label: "Cancel" },
                  events: { press: { set: { inviting: false } } },
                },
                {
                  component: "button",
                  props: { label: "Send invitation", variant: "primary" },
                  events: {
                    press: {
                      action: "team.invite",
                      payload: { email: { shared: "email" }, role: { shared: "role" } },
                      set: { inviting: false },
                    },
                  },
                },
              ],
            },
          },
        ],
      },
    },
  },
  {
    name: "notifications",
    title: "Notifications",
    request:
      "Notification settings with a checkbox each for comments, mentions and the weekly summary, a choice of where they arrive, and a save button.",
    spec: {
      component: "stack",
      props: { gap: "lg" },
      shared: { comments: true, mentions: true, summary: false, channel: "email" },
      slots: {
        items: [
          heading("Notifications", "What we tell you about, and where."),
          {
            component: "stack",
            props: { gap: "sm" },
            slots: {
              items: [
                checkbox("Comments on my reports", "comments"),
                checkbox("Mentions of me", "mentions"),
                checkbox("A summary every week", "summary"),
              ],
            },
          },
          {
            component: "field",
            props: { label: "Send them to" },
            slots: {
              control: {
                component: "select",
                state: { value: { shared: "channel" } },
                slots: { options: [option("email", "Email"), option("app", "The app")] },
              },
            },
          },
          {
            component: "button",
            props: { label: "Save", variant: "primary" },
            events: {
              press: {
                action: "notifications.save",
                payload: {
                  comments: { shared: "comments" },
                  mentions: { shared: "mentions" },
                  summary: { shared: "summary" },
                  channel: { shared: "channel" },
                },
              },
            },
          },
        ],
      },
    },
  },
];

/** What a spec on the site may run. The site only logs them. */
export const screenActions: Readonly<Record<string, SpecAction & { description: string }>> = {
  "reports.create": { description: "Creates a report.", allowAgent: true },
  "settings.save": {
    description: "Saves the email address and the plan.",
    allowAgent: true,
    payload: { email: prop.text(), plan: prop.text({ nullable: true }) },
  },
  "account.requestClose": { description: "Asks to close the account.", allowAgent: true },
  "team.invite": {
    description: "Sends an invitation.",
    allowAgent: true,
    payload: { email: prop.text(), role: prop.text({ nullable: true }) },
  },
  "notifications.save": {
    description: "Saves what a person is told about, and where.",
    allowAgent: true,
    payload: {
      comments: prop.boolean(),
      mentions: prop.boolean(),
      summary: prop.boolean(),
      channel: prop.text({ nullable: true }),
    },
  },
};
