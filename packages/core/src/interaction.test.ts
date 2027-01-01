import { collections, token } from "@uiuxengine/tokens";
import { describe, expect, expectTypeOf, it } from "vitest";
import { emitCSS } from "./css.ts";
import {
  ariaAttributes,
  componentClass,
  type DesignDefinition,
  dataAttributes,
  defineContract,
  defineDesign,
  type EventPayload,
  event,
  type InferState,
  keyOf,
  partAriaAttributes,
  payloadSchema,
  previewCases,
  prop,
  rootRelationAttributes,
  slot,
  specRegistry,
  state,
  stateSchema,
  toSpecSchema,
  validateContract,
  validateDesign,
  validatePayload,
  validateProps,
  validateSpec,
  validateState,
} from "./index.ts";
import { effectiveStates } from "./states.ts";
import { payloadFitProblem } from "./validate.ts";

/** The lookup for designs that contain no other component. */
const standalone = { component: () => undefined };

const picker = defineContract({
  id: "test.picker",
  name: "picker",
  version: "1.0.0",
  props: {
    accessibleLabel: prop.text({ required: true }),
    placeholder: prop.text(),
  },
  slots: { options: slot.content({ accepts: ["test.choice"], multiple: true }) },
  state: {
    open: state.boolean({ event: "openChange" }),
    value: state.text({ event: "valueChange" }),
    highlighted: state.boolean(),
  },
  events: {
    openChange: event({ payload: { open: prop.boolean() } }),
    valueChange: event({ payload: { value: prop.text({ nullable: true }) } }),
  },
  constraints: [keyOf("value", "options")],
  semantics: {
    role: "generic",
    nativeElement: "div",
    parts: {
      trigger: {
        role: "combobox",
        nativeElement: "button",
        label: "accessibleLabel",
        states: { open: "aria-expanded" },
        controls: "list",
        activeDescendant: "list",
      },
      list: { role: "listbox", label: "accessibleLabel" },
    },
  },
});

const pickerDesign = defineDesign({
  component: "test.picker",
  axes: [],
  states: {
    pointer: { kind: "pointer", values: ["rest", "hover"], part: "trigger" },
    focus: { kind: "focus", part: "trigger" },
    open: { kind: "state", state: "open" },
  },
  root: {
    id: "root",
    kind: "frame",
    layout: { direction: "vertical" },
    children: [
      {
        id: "trigger",
        kind: "frame",
        layout: { direction: "horizontal" },
        children: [
          {
            id: "value",
            kind: "text",
            content: { selectedText: { state: "value", slot: "options", empty: "placeholder" } },
            placeholder: "Choose",
            style: { color: token("color.fg.default") },
          },
        ],
      },
      {
        id: "list",
        kind: "frame",
        overlay: {
          anchor: "trigger",
          open: "open",
          side: "block-end",
          align: "start",
          offset: 4,
          flip: "block",
        },
        scroll: { block: 200 },
        layout: { direction: "vertical" },
        children: [
          {
            id: "options",
            kind: "slot",
            source: { slot: "options" },
            layout: { direction: "vertical" },
          },
        ],
      },
    ],
  },
  rules: [
    {
      id: "hover",
      when: { states: { pointer: "hover" } },
      set: { trigger: { style: { fill: token("color.bg.canvas") } } },
    },
  ],
});

describe("component state", () => {
  it("types state and payloads from the contract", () => {
    expectTypeOf<InferState<typeof picker>["value"]>().toEqualTypeOf<string | null>();
    expectTypeOf<InferState<typeof picker>["open"]>().toEqualTypeOf<boolean>();
    expectTypeOf<EventPayload<typeof picker, "valueChange">>().toEqualTypeOf<{
      value: string | null;
    }>();
  });

  it("accepts a well-formed contract", () => {
    expect(validateContract(picker)).toEqual([]);
  });

  it("reports state, payload, item and keyOf mistakes", () => {
    const broken = defineContract({
      id: "test.broken",
      name: "broken",
      version: "1.0.0",
      props: { label: prop.text({ nullable: true }), flag: prop.boolean() },
      slots: { icon: slot.icon() },
      state: {
        label: state.boolean(),
        value: state.text({ event: "valueChange", initial: 3 as never }),
        open: state.boolean({ event: "missing" }),
      },
      events: {
        valueChange: event({ payload: { value: prop.text() } }),
        go: event({ payload: { to: prop.destination() as never } }),
      },
      item: { key: "label", text: "flag" },
      constraints: [keyOf("open", "icon")],
      semantics: {
        role: "generic",
        activeDescendant: "nowhere",
        parts: {
          trigger: { role: "combobox", controls: "trigger", multiselectable: true },
          list: { role: "listbox", labelledBy: "trigger" },
          panel: { role: "group", labelledBy: "nowhere" },
        },
      },
    } as never);
    expect(validateContract(broken).map((issue) => `${issue.path}: ${issue.message}`)).toEqual([
      "props.label: Only payload fields can be nullable.",
      "events.go.payload.to: A payload can't carry a destination.",
      'state.label: "label" is also a prop, slot or event.',
      "state.value: initial must be a string or null.",
      'state.value: "valueChange" needs a payload field "value" that holds a text.',
      'state.open: Its event "missing" isn\'t declared.',
      'item.key: "label" must be a required text prop.',
      'item.text: "flag" must be a text prop.',
      'constraints.0: "open" must be a text or list state.',
      'constraints.0: "icon" must be a content slot.',
      'semantics.activeDescendant: "nowhere" must be a semantic part or "root".',
      expect.stringContaining("semantics.parts.trigger.multiselectable:"),
      'semantics.parts.trigger.controls: "trigger" must be another semantic part.',
      'semantics.parts.list.labelledBy: A combobox names other elements by its value. Label "list" with a prop instead.',
      'semantics.parts.panel.labelledBy: "nowhere" must be another semantic part.',
    ]);
  });

  it("takes initial values for controllable state only", () => {
    expect(validateState(picker, { open: true, value: null })).toMatchObject({
      ok: true,
      value: { open: true, value: null },
    });
    const result = validateState(
      picker,
      { highlighted: true, value: 1, nope: 1 },
      { path: "state" },
    );
    expect(result.issues.map((issue) => [issue.code, issue.path])).toEqual([
      ["unknown_state", "state.highlighted"],
      ["invalid_type", "state.value"],
      ["unknown_state", "state.nope"],
    ]);
    expect(stateSchema(picker)).toMatchObject({
      properties: {
        open: { anyOf: [{ type: "boolean" }, { required: ["shared"] }] },
        value: { anyOf: [{ type: ["string", "null"] }, { required: ["shared"] }] },
      },
      additionalProperties: false,
    });
  });

  it("validates payloads: required fields, no extra fields and no payload without a schema", () => {
    const def = { value: prop.text({ nullable: true }), note: prop.text({ required: false }) };
    expect(validatePayload(def, { value: null })).toMatchObject({
      ok: true,
      value: { value: null },
    });
    expect(validatePayload(def, {}).issues.map((issue) => issue.code)).toEqual([
      "missing_required",
    ]);
    expect(validatePayload(def, { value: "a", extra: 1 }).issues.map((i) => i.code)).toEqual([
      "invalid_payload",
    ]);
    expect(validatePayload({ value: prop.list() }, { value: ["a", 2] }).ok).toBe(false);
    expect(validatePayload(undefined, undefined).ok).toBe(true);
    expect(validatePayload(undefined, {}).issues.map((issue) => issue.code)).toEqual([
      "invalid_payload",
    ]);
    expect(payloadSchema(undefined)).toEqual({ not: {} });
    expect(payloadSchema(def)).toMatchObject({ required: ["value"], additionalProperties: false });
  });

  it("checks that one payload can be passed where another is expected", () => {
    const text = { value: prop.text() };
    const nullable = { value: prop.text({ nullable: true }) };
    expect(payloadFitProblem(text, nullable)).toBeUndefined();
    expect(payloadFitProblem(nullable, text)).toBe('"value" can be null.');
    expect(payloadFitProblem(undefined, text)).toBe('"value" is required but not provided.');
    expect(payloadFitProblem({ value: prop.boolean() }, text)).toBe(
      '"value" is boolean, not text.',
    );
  });

  it("leaves keyOf to the renderer when validating props", () => {
    expect(validateProps(picker, { accessibleLabel: "Fruit" }).ok).toBe(true);
  });
});

describe("payload fit for a required action field", () => {
  const takesNote = { note: prop.text() };
  const fit = (required: boolean) =>
    payloadFitProblem({ note: prop.text({ required }) }, takesNote);

  it("accepts an event field the event always reports", () => {
    expect(fit(true)).toBeUndefined();
  });

  it("rejects an event field the event may leave out", () => {
    expect(fit(false)).toBe('"note" is required but not always provided.');
    expect(
      payloadFitProblem(
        { note: prop.text({ required: false }) },
        {
          note: prop.text({ required: false }),
        },
      ),
    ).toBeUndefined();
  });

  // Limitation: value bounds are checked at dispatch, not when a binding is validated.
  it("leaves value bounds to dispatch", () => {
    const bounded = { count: prop.number({ min: 1, max: 5, integer: true }) };
    expect(payloadFitProblem({ count: prop.number() }, bounded)).toBeUndefined();
    expect(validatePayload(bounded, { count: 9.5 }).ok).toBe(false);
    const short = { value: prop.text({ maxLength: 3 }) };
    expect(payloadFitProblem({ value: prop.text() }, short)).toBeUndefined();
    expect(validatePayload(short, { value: "long" }).ok).toBe(false);
  });
});

describe("specs with state, keys and payloads", () => {
  const choice = defineContract({
    id: "test.choice",
    name: "choice",
    version: "1.0.0",
    props: { value: prop.text({ required: true }), label: prop.text({ required: true }) },
    item: { key: "value", text: "label" },
    state: { selected: state.boolean() },
    semantics: { role: "option", states: { selected: "aria-selected" } },
  });
  const optionalLabel = defineContract({
    ...picker,
    id: "test.loose",
    props: { ...picker.props, accessibleLabel: prop.text() },
    slots: { options: slot.content({ accepts: ["test.choice"], multiple: true }) },
  });
  const registry = specRegistry({
    components: [picker, choice, optionalLabel],
    icons: [],
    actions: {
      "size.set": { payload: { value: prop.text({ nullable: true }) }, allowAgent: true },
      "size.count": { payload: { count: prop.number() }, allowAgent: true },
      "panel.toggle": { allowAgent: true },
    },
  });
  const options = (...values: string[]) =>
    values.map((value) => ({ component: "test.choice", props: { value, label: value } }));
  const node = (extra: Record<string, unknown> = {}) => ({
    component: "test.picker",
    props: { accessibleLabel: "Size" },
    slots: { options: options("s", "m", "l") },
    ...extra,
  });
  const codes = (input: unknown) =>
    validateSpec(input, registry).issues.map(({ code, path }) => `${code} ${path}`);

  it("takes a key and initial controllable state, and keeps only what the spec gave", () => {
    const result = validateSpec(node({ key: "size", state: { value: "m" } }), registry);
    expect(result.ok).toBe(true);
    expect(result.ok && result.value[0]).toMatchObject({ key: "size", state: { value: "m" } });
    expect(validateSpec(node(), registry).ok && validateSpec(node(), registry)).toMatchObject({
      value: [{ state: {} }],
    });
  });

  it("rejects owner-set state, state of the wrong type and unknown state", () => {
    expect(codes(node({ state: { highlighted: true, open: "yes", size: 1 } }))).toEqual([
      "unknown_state state.highlighted",
      "invalid_type state.open",
      "unknown_state state.size",
    ]);
    expect(
      codes(node({ slots: { options: [{ ...options("s")[0], state: { selected: true } }] } })),
    ).toEqual(["unknown_state slots.options.0.state.selected"]);
  });

  it("requires a state's value to name an item, and item keys to be unique", () => {
    expect(codes(node({ state: { value: "xl" } }))).toEqual(["constraint state.value"]);
    expect(codes(node({ slots: { options: options("s", "s") } }))).toEqual([
      "duplicate_key slots.options.1.props.value",
    ]);
    expect(codes(node({ state: { value: null } }))).toEqual([]);
  });

  it("treats prototype names as ordinary keys", () => {
    expect(
      codes(node({ state: { value: "__proto__" }, slots: { options: options("__proto__") } })),
    ).toEqual([]);
    expect(codes([node({ key: "__proto__" }), node({ key: "constructor" })])).toEqual([]);
    expect(codes(node({ slots: { options: options("__proto__", "__proto__") } }))).toEqual([
      "duplicate_key slots.options.1.props.value",
    ]);
  });

  it("reports own __proto__ fields from parsed JSON, and pollutes no prototype", () => {
    const parsed = JSON.parse(
      '{"component":"test.picker","props":{"accessibleLabel":"Size","__proto__":{"polluted":true}},"state":{"__proto__":{"polluted":true}},"slots":{"options":[]}}',
    );
    expect(codes(parsed)).toEqual([
      "unknown_prop props.__proto__",
      "unknown_state state.__proto__",
    ]);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  it("requires keys to be non-empty, short and unique among siblings", () => {
    expect(codes([node({ key: "a" }), node({ key: "a" }), node({ key: "" })])).toEqual([
      "duplicate_key 1.key",
      "invalid_type 2.key",
    ]);
    expect(codes(node({ key: "k".repeat(201) }))).toEqual(["too_long key"]);
    const keyed = options("s", "m").map((option) => ({ ...option, key: "same" }));
    expect(codes(node({ slots: { options: keyed } }))).toEqual([
      "duplicate_key slots.options.1.key",
    ]);
  });

  it("requires a part's label in a spec, which can't point at a label outside", () => {
    expect(codes({ ...node(), component: "test.loose", props: {} })).toEqual([
      "missing_required props.accessibleLabel",
    ]);
  });

  it("binds an event only to an action its payload fits", () => {
    expect(codes(node({ events: { valueChange: { action: "size.set" } } }))).toEqual([]);
    expect(codes(node({ events: { openChange: { action: "panel.toggle" } } }))).toEqual([]);
    expect(codes(node({ events: { valueChange: { action: "size.count" } } }))).toEqual([
      "invalid_payload events.valueChange.action",
    ]);
  });

  it("counts every node, options included, up to 500 by default", () => {
    const many = (count: number) =>
      node({ slots: { options: options(...Array.from({ length: count }, (_, i) => `o${i}`)) } });
    expect(codes(many(499))).toEqual([]);
    expect(codes(many(500))).toEqual(["out_of_range slots.options.499"]);
  });

  it("describes key and state in the spec schema, and requires part labels", () => {
    const schema = JSON.stringify(toSpecSchema({ components: [optionalLabel, choice] }));
    expect(schema).toContain('"key":{');
    expect(schema).toContain(
      '"state":{"type":"object","properties":{"open":{"anyOf":[{"type":"boolean"}',
    );
    expect(schema).toContain('"required":["accessibleLabel"]');
  });
});

describe("part semantics", () => {
  const id = (part: string) => `p-${part}`;

  it("sets roles, states and relationships on parts, and keeps parts off the root", () => {
    expect(ariaAttributes(picker, { accessibleLabel: "Fruit" }, { open: true })).toEqual({});
    expect(
      partAriaAttributes(picker, "trigger", {
        props: { accessibleLabel: "Fruit" },
        state: { open: true },
        id,
        activeId: "option-2",
      }),
    ).toEqual({
      role: "combobox",
      "aria-label": "Fruit",
      "aria-expanded": "true",
      "aria-controls": "p-list",
      "aria-haspopup": "listbox",
      "aria-activedescendant": "option-2",
    });
    expect(partAriaAttributes(picker, "list", { props: { accessibleLabel: "Fruit" }, id })).toEqual(
      { role: "listbox", "aria-label": "Fruit" },
    );
  });

  it("states multiple selection on a listbox root", () => {
    const list = {
      semantics: { role: "listbox", multiselectable: true, activeDescendant: "root" },
    } as const;
    expect(ariaAttributes(list, {}, {}, "item-1")).toEqual({
      role: "listbox",
      "aria-multiselectable": "true",
      "aria-activedescendant": "item-1",
    });
  });

  it("names and describes the root by its parts, leaving out hidden ones (ADR 0034)", () => {
    const panel = defineContract({
      id: "test.panel",
      name: "panel",
      version: "1.0.0",
      props: { heading: prop.text({ required: true }), note: prop.text() },
      semantics: {
        role: "dialog",
        nativeElement: "dialog",
        labelledBy: "heading",
        describedBy: ["note"],
        parts: { heading: { role: "heading", nativeElement: "h2" } },
      },
    });
    const text = (part: string) => ({
      id: part,
      kind: "text" as const,
      content: { prop: part },
      placeholder: part,
      style: {},
    });
    const panelDesign = defineDesign({
      component: "test.panel",
      axes: [],
      states: {},
      root: {
        id: "root",
        kind: "frame",
        layout: { direction: "vertical" },
        style: { foreground: token("color.fg.default") },
        children: [text("heading"), text("note")],
      },
      rules: [],
    });
    expect(validateContract(panel)).toEqual([]);
    expect(validateDesign(panelDesign, panel, standalone)).toEqual([]);
    expect(ariaAttributes(panel, { heading: "Rename" })).toEqual({});
    expect(rootRelationAttributes(panel, { id })).toEqual({
      "aria-labelledby": "p-heading",
      "aria-describedby": "p-note",
    });
    expect(rootRelationAttributes(panel, { id, shown: (part) => part !== "note" })).toEqual({
      "aria-labelledby": "p-heading",
    });
    // A component that shows nothing while closed has previews that hold it open.
    expect(previewCases(panel, panelDesign).map((preview) => preview.forced)).toEqual([{}]);
    const shut = { ...panel, state: { open: state.boolean(), busy: state.text() } };
    expect(
      previewCases(shut, { ...panelDesign, previewState: { open: true } }).map(
        (preview) => preview.forced,
      ),
    ).toEqual([{ "data-uiux-open": "" }]);
    expect(
      validateDesign(
        {
          ...panelDesign,
          states: { open: { kind: "state", state: "open" } },
          previewState: { open: true, busy: true, gone: true },
        },
        shut,
        standalone,
      ).map((issue) => `${issue.path}: ${issue.message}`),
    ).toEqual([
      'previewState.open: "open" is a state dimension, which previews vary.',
      'previewState.busy: "busy" must be a boolean state, held on.',
      'previewState.gone: "gone" must be a boolean state, held on.',
    ]);

    const broken = { ...panel, semantics: { ...panel.semantics, labelledBy: "nowhere" } };
    expect(validateContract(broken).map((issue) => `${issue.path}: ${issue.message}`)).toEqual([
      'semantics.labelledBy: "nowhere" must be a semantic part.',
    ]);
    const missing = { ...panelDesign, root: { ...panelDesign.root, children: [text("heading")] } };
    expect(validateDesign(missing, panel, standalone).map((issue) => issue.message)).toContain(
      'describedBy names "note", which isn\'t a part.',
    );
  });
});

describe("state dimensions and overlays", () => {
  it("accepts a design with a state dimension, part states, an overlay and derived text", () => {
    expect(validateDesign(pickerDesign, picker, standalone)).toEqual([]);
  });

  it("follow forcing first, then the component's state", () => {
    expect(effectiveStates(pickerDesign, {}, {}, { open: true })).toMatchObject({ open: true });
    expect(effectiveStates(pickerDesign, {}, { open: false }, { open: true })).toMatchObject({
      open: false,
    });
    expect(dataAttributes(pickerDesign, {}, { open: true })).toMatchObject({
      "data-uiux-open": "",
    });
    expect(dataAttributes(pickerDesign, {}, { open: false })).not.toHaveProperty("data-uiux-open");
  });

  it("report overlay, part and derived text mistakes", () => {
    const broken = JSON.parse(JSON.stringify(pickerDesign)) as {
      states: Record<string, unknown>;
      root: { children: Record<string, unknown>[] };
    };
    broken.states.pointer = { kind: "pointer", values: ["rest"], part: "missing" };
    broken.states.open = { kind: "state", state: "value" };
    const [trigger, list] = broken.root.children as [
      { children: Record<string, unknown>[] },
      Record<string, unknown>,
    ];
    trigger.children[0] = {
      id: "value",
      kind: "text",
      content: { selectedText: { state: "open", slot: "options", empty: "missing" } },
      placeholder: "Choose",
    };
    list.overlay = { anchor: "list", open: "highlighted", side: "left", align: "middle" };
    list.id = "popup";
    expect(
      validateDesign(broken as unknown as DesignDefinition, picker, standalone).map(
        (issue) => issue.message,
      ),
    ).toEqual(
      expect.arrayContaining([
        'Unknown part "missing".',
        '"value" must be a boolean state.',
        '"open" must be a text state.',
        '"missing" must be a text prop.',
        'A state dimension must follow "highlighted".',
        'side "left" isn\'t block-start, block-end, inline-start, inline-end.',
        'align "middle" isn\'t start, center or end.',
        'Unknown anchor part "list".',
        'The contract\'s semantic part "list" has no design part.',
      ]),
    );
  });

  it("emit a popover that is anchored where anchor positioning is supported, and scrolls", () => {
    const css = emitCSS(picker, pickerDesign, collections);
    expect(css).toContain("[popover]:not(:popover-open)");
    expect(css).toContain("@supports (position-area: block-end)");
    expect(css).toContain("position-try-fallbacks: flip-block");
    expect(css).toContain("max-block-size: 200px");
    expect(css).toContain("overscroll-behavior: contain");
    expect(css).toContain(":not([data-uiux-open])");
    expect(css).toContain(':has(> [data-uiux-part="trigger"]:hover)');
  });

  describe("beside its anchor", () => {
    const changed = (change: (design: DesignDefinition) => void) => {
      const design = JSON.parse(JSON.stringify(pickerDesign)) as DesignDefinition;
      change(design);
      return design;
    };
    const listOf = (design: DesignDefinition) => {
      const part = design.root.children[1];
      if (part?.kind !== "frame" || !part.overlay) throw new Error("No list.");
      return part as typeof part & { overlay: NonNullable<typeof part.overlay> };
    };
    const messages = (design: DesignDefinition) =>
      validateDesign(design, picker, standalone).map(({ message }) => message);

    it("is placed along the inline axis, and turns to the other side along it", () => {
      const design = changed((draft) => {
        const { overlay } = listOf(draft);
        Object.assign(overlay, { side: "inline-end", align: "start", flip: "inline" });
      });
      expect(messages(design)).toEqual([]);
      const css = emitCSS(picker, design, collections);
      expect(css).toContain("position-area: inline-end span-block-end;");
      expect(css).toContain("margin-inline-start: 4px;");
      expect(css).toContain("position-try-fallbacks: flip-inline;");
    });

    it("can be where a rule puts it, in the flow of a preview too", () => {
      const design = changed((draft) => {
        draft.rules = [
          ...draft.rules,
          {
            id: "beside",
            when: { states: { open: true } },
            set: {
              root: { layout: { direction: "horizontal" } },
              list: { overlay: { side: "inline-end", flip: "inline" } },
            },
          },
        ];
      });
      expect(messages(design)).toEqual([]);
      const css = emitCSS(picker, design, collections);
      const rule = css.slice(css.indexOf("/* beside */"));
      expect(rule).toContain("position-area: inline-end");
      expect(rule).toMatch(/:not\(\[popover\]\) \{\n {2}margin: 0;[^}]*margin-inline-start: 4px;/);
    });

    it("flips along the axis of its side only, and only an overlay is placed", () => {
      const flipped = changed((draft) => {
        Object.assign(listOf(draft).overlay, { side: "inline-end", flip: "block" });
      });
      expect(messages(flipped)).toEqual(['flip "block" isn\'t "inline", the axis of its side.']);
      const placed = changed((draft) => {
        draft.rules = [
          { id: "odd", when: {}, set: { trigger: { overlay: { side: "inline-end" } } } },
        ];
      });
      expect(messages(placed)).toContain("\"trigger\" isn't an overlay, so a rule can't place it.");
    });
  });

  describe("in a forced preview, without popover", () => {
    const list = `.${componentClass(picker)} > [data-uiux-part="list"]:not([popover])`;
    const literal = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const inPlace = (css: string) => css.match(new RegExp(`^${literal(list)} \\{\\n[^}]*\\}`, "m"));
    const variant = (change: (design: DesignDefinition) => void) => {
      const design = JSON.parse(JSON.stringify(pickerDesign)) as DesignDefinition;
      change(design);
      return emitCSS(picker, design, collections);
    };
    const listOf = (design: DesignDefinition) => {
      const part = design.root.children[1];
      if (part?.kind !== "frame" || !part.overlay) throw new Error("No list.");
      return part as typeof part & { overlay: NonNullable<typeof part.overlay> };
    };

    it("sits below its anchor with the offset and alignment, outside @supports", () => {
      const css = emitCSS(picker, pickerDesign, collections);
      expect(inPlace(css)?.[0]).toBe(
        `${list} {\n  align-self: flex-start;\n  margin-block-start: 4px;\n}`,
      );
      expect(css.indexOf(`${list} {`)).toBeLessThan(css.indexOf("@supports"));
    });

    it("is at least as wide as the frame when it matches its anchor's width", () => {
      const css = variant((design) => {
        listOf(design).overlay.matchAnchorWidth = true;
        listOf(design).overlay.align = "end";
      });
      expect(inPlace(css)?.[0]).toBe(
        `${list} {\n  align-self: flex-end;\n  margin-block-start: 4px;\n  min-inline-size: 100%;\n}`,
      );
    });

    it("takes the frame's gap off the offset, which the flow already puts in", () => {
      const tokenGap = variant((design) => {
        design.root.layout.gap = token("control.gap.sm");
        listOf(design).overlay.offset = token("control.gap.sm");
      });
      expect(inPlace(tokenGap)?.[0]).toContain(
        "margin-block-start: calc(var(--uiux-control-gap-sm) - var(--uiux-control-gap-sm));",
      );
      const noOffset = variant((design) => {
        design.root.layout.gap = 8;
        delete listOf(design).overlay.offset;
      });
      expect(inPlace(noOffset)?.[0]).toContain("margin-block-start: calc(0px - 8px);");
    });

    it("stays where the flow puts it when its anchor isn't right before it in a vertical frame", () => {
      const notAdjacent = variant((design) => {
        const [trigger, ...rest] = design.root.children;
        if (!trigger) throw new Error("No trigger.");
        const hint = {
          id: "hint",
          kind: "frame",
          layout: { direction: "horizontal" },
          children: [],
        };
        design.root.children = [trigger, hint as typeof trigger, ...rest];
      });
      expect(inPlace(notAdjacent)).toBeNull();
      const horizontal = variant((design) => {
        design.root.layout.direction = "horizontal";
      });
      expect(inPlace(horizontal)).toBeNull();
    });
  });
});
