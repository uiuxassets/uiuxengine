import { icon } from "@uiuxengine/core";
import type { WorkbenchNode } from "./node.ts";

/**
 * A curated starting point for the workbench, merged over the definition's example. Scenarios are
 * data like specs, and a test validates every one against its contract.
 */
export interface Scenario {
  title: string;
  props?: WorkbenchNode["props"];
  slots?: WorkbenchNode["slots"];
  state?: WorkbenchNode["state"];
}

const button = (label: string, variant: string) => ({
  component: "engine.button",
  props: { label, variant },
});

/** Scenarios by definition id. A definition without any starts from its example alone. */
export const scenarios: Readonly<Record<string, readonly Scenario[]>> = {
  "engine.button": [
    { title: "With an icon", props: { label: "New report" }, slots: { leadingIcon: icon("plus") } },
    {
      title: "Icon only",
      props: { label: undefined, accessibleLabel: "Settings", variant: "ghost" },
      slots: { leadingIcon: icon("gear") },
    },
    { title: "Loading", props: { label: "Saving", loading: true } },
  ],
  "engine.input": [
    {
      title: "Email with an icon",
      props: { type: "email", placeholder: "name@example.com", accessibleLabel: "Email" },
      slots: { leadingIcon: icon("envelope") },
    },
    { title: "Invalid", props: { invalid: true }, state: { value: "Not an email" } },
  ],
  "engine.field": [
    {
      title: "With an error",
      props: { label: "Email", error: "Enter an email address.", invalid: true },
      slots: {
        control: { component: "engine.input", props: { type: "email", invalid: true } },
      },
    },
    {
      title: "With a select",
      props: { label: "Fruit", description: "We'll bring some to the meeting." },
      slots: {
        control: {
          component: "engine.select",
          props: {
            placeholder: "Choose a fruit",
            options: [
              { component: "engine.option", props: { value: "apple", label: "Apple" } },
              { component: "engine.option", props: { value: "pear", label: "Pear" } },
            ],
          },
        },
      },
    },
  ],
  "engine.dialog": [
    {
      title: "Confirm a deletion",
      props: {
        title: "Delete report?",
        description: "The report and its history are deleted for everyone. This can't be undone.",
        size: "sm",
      },
      slots: {
        content: undefined,
        actions: [button("Cancel", "secondary"), button("Delete", "danger")],
      },
    },
  ],
  "engine.empty-state": [
    {
      title: "In a panel",
      props: {
        size: "sm",
        title: "No filters",
        description: "Add a filter to narrow the list.",
      },
      slots: { icon: icon("filter"), action: button("Add filter", "secondary") },
    },
  ],
};
