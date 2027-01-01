import { type ReactNode, useEffect, useLayoutEffect } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";
import { Checkbox } from "./checkbox.tsx";
import { Input } from "./input.tsx";
import { Option } from "./option.tsx";
import { SearchField } from "./search.tsx";
import { Select } from "./select.tsx";
import { Textarea } from "./textarea.tsx";

afterEach(() => {
  vi.restoreAllMocks();
});

const NAMES = ["input", "textarea", "search", "checkbox", "select"];

function Host(props: { children: ReactNode; beforeEffects: () => void; afterEffects: () => void }) {
  const { children, beforeEffects, afterEffects } = props;
  useLayoutEffect(beforeEffects, [beforeEffects]);
  useEffect(afterEffects, [afterEffects]);
  return children;
}

/** Renders into the page, and runs `beforeEffects` between the commit and the effects. */
async function commit(children: ReactNode, beforeEffects: (host: HTMLElement) => void) {
  const host = document.body.appendChild(document.createElement("div"));
  const root = createRoot(host);
  await new Promise<void>((resolve) => {
    root.render(
      <Host beforeEffects={() => beforeEffects(host)} afterEffects={resolve}>
        {children}
      </Host>,
    );
  });
  root.unmount();
  host.remove();
}

const controls = (
  <>
    <Input id="input" />
    <Textarea id="textarea" />
    <SearchField id="search" />
    <Checkbox id="checkbox" />
    <Select id="select">
      <Option value="apple" label="Apple" />
    </Select>
  </>
);

it("reports a missing name, but not once the host has taken the controls out of the page", async () => {
  const error = vi.spyOn(console, "error").mockImplementation(() => {});
  const reported = () =>
    error.mock.calls.filter(([message]) => String(message).includes("has no accessible name"));

  await commit(controls, () => {});
  expect(reported()).toHaveLength(NAMES.length);
  error.mockClear();

  const labelled = (
    <>
      {NAMES.map((name) => (
        <label key={name} htmlFor={name}>
          {name}
        </label>
      ))}
      {controls}
    </>
  );
  await commit(labelled, () => {});
  expect(reported()).toEqual([]);
  await commit(labelled, (host) => host.remove());
  expect(reported()).toEqual([]);
});
