import { collections } from "@uiuxengine/tokens";
import { describe, expect, it } from "vitest";
import { emitCSS } from "./css.ts";
import {
  defineContract,
  defineDesign,
  prop,
  resolveDesign,
  type TextLayout,
  validateDesign,
} from "./index.ts";

/** The lookup for designs that contain no other component. */
const standalone = { component: () => undefined };

const contract = defineContract({
  id: "test.note",
  name: "note",
  version: "1.0.0",
  props: {
    size: prop.enum(["sm", "lg"], { default: "sm" }),
    title: prop.text(),
    body: prop.text(),
  },
  semantics: { role: "note" },
});

function design(body: TextLayout, rule?: TextLayout) {
  return defineDesign({
    component: "test.note",
    axes: ["size"],
    states: {},
    root: {
      id: "root",
      kind: "frame",
      layout: { direction: "vertical", width: { fixed: 240 } },
      style: { foreground: { token: "color.fg.default" } },
      children: [
        {
          id: "title",
          kind: "text",
          content: { prop: "title" },
          placeholder: "Title",
          style: { fontSize: 14 },
        },
        {
          id: "body",
          kind: "text",
          content: { prop: "body" },
          placeholder: "Body",
          layout: body,
          style: { fontSize: 14, lineHeight: 20 },
        },
      ],
    },
    rules: rule
      ? [{ id: "lg", when: { props: { size: "lg" } }, set: { body: { layout: rule } } }]
      : [],
  });
}

const css = (body: TextLayout, rule?: TextLayout) =>
  emitCSS(contract, design(body, rule), collections);
const messages = (body: TextLayout, rule?: TextLayout) =>
  validateDesign(design(body, rule), contract, standalone).map(
    (issue) => `${issue.path}: ${issue.message}`,
  );

describe("text layout", () => {
  it("keeps text on one line that hugs its content by default", () => {
    expect(css({})).toContain('.test-note > [data-uiux-part="title"] {\n  white-space: nowrap;\n');
  });

  it("wraps words, clamps lines and fills the parent's width", () => {
    expect(css({ wrap: "words", truncate: "end", maxLines: 3, width: "fill" })).toContain(
      [
        '.test-note > [data-uiux-part="body"] {',
        "  white-space: normal;",
        "  overflow-wrap: anywhere;",
        "  overflow: hidden;",
        "  text-overflow: ellipsis;",
        "  display: -webkit-box;",
        "  -webkit-box-orient: vertical;",
        "  -webkit-line-clamp: 3;",
        "  align-self: stretch;",
      ].join("\n"),
    );
  });

  it("truncates a single line with an ellipsis", () => {
    const output = css({ truncate: "end", width: "fill" });
    expect(output).toContain(
      "  white-space: nowrap;\n  overflow: hidden;\n  text-overflow: ellipsis;",
    );
    expect(output).not.toContain("line-clamp");
  });

  it("lets rules change the layout, emitting each changed group in full", () => {
    const output = css({ truncate: "end", width: "fill" }, { wrap: "words", maxLines: 2 });
    expect(output).toContain(
      [
        '.test-note:where([data-uiux-size="lg"]) > [data-uiux-part="body"] {',
        "  white-space: normal;",
        "  overflow-wrap: anywhere;",
        "  display: -webkit-box;",
        "  -webkit-box-orient: vertical;",
        "  -webkit-line-clamp: 2;",
        "}",
      ].join("\n"),
    );
    const resolved = resolveDesign(
      design({ truncate: "end", width: "fill" }, { wrap: "words", maxLines: 2 }),
      {
        props: { size: "lg" },
      },
    );
    expect(resolved.children[1]).toMatchObject({
      layout: { wrap: "words", truncate: "end", maxLines: 2, width: "fill" },
    });
  });

  it("accepts the layouts that mean the same in CSS and Figma", () => {
    expect(messages({})).toEqual([]);
    expect(messages({ truncate: "end", width: "fill" })).toEqual([]);
    expect(messages({ wrap: "words", width: { fixed: 200 } })).toEqual([]);
    expect(
      messages({ wrap: "words", truncate: "end", maxLines: 2, width: "fill", maxWidth: 320 }),
    ).toEqual([]);
  });

  it("rejects layouts a platform can't show the same way", () => {
    expect(messages({ wrap: "words" })).toEqual([
      "nodes.body: A text that wraps or truncates needs a width: fill or fixed.",
    ]);
    expect(messages({ width: "fill" })).toEqual([
      "nodes.body: A text that neither wraps nor truncates hugs its content. Let it wrap or truncate.",
    ]);
    expect(messages({ maxLines: 2, width: "fill", wrap: "words" })).toEqual([
      'nodes.body: maxLines needs truncate: "end".',
    ]);
    expect(messages({ truncate: "end", maxLines: 2, width: "fill" })).toEqual([
      'nodes.body: More than one line needs wrap: "words".',
    ]);
    expect(messages({ wrap: "words", truncate: "end", width: "fill" })).toEqual([
      "nodes.body: A wrapping text that truncates needs maxLines.",
    ]);
    expect(messages({ wrap: "words", truncate: "end", maxLines: 0.5, width: "fill" })).toEqual([
      "nodes.body: maxLines must be a whole number of at least 1.",
    ]);
  });

  it("checks rules against the layout they produce", () => {
    expect(messages({ truncate: "end", width: "fill" }, { maxLines: 3 })).toEqual([
      'rules.lg.body: More than one line needs wrap: "words".',
    ]);
    expect(
      messages({ truncate: "end", width: "fill" }, { direction: "vertical" } as TextLayout),
    ).toEqual(['rules.lg: "body" is a text; it can\'t set direction.']);
  });
});
