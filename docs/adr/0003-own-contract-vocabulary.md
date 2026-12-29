# 0003: Own contract vocabulary

## Status

Accepted

## Context

A contract must produce TypeScript types, JSON Schema, Figma component properties, runtime validation and agent metadata. General schema libraries (Zod, Valibot) allow refinements and transforms that can't be serialized and have no Figma equivalent, and they would become a foundational dependency.

## Decision

Engine owns a small vocabulary, authored with helpers that return plain data:

- props: `prop.enum`, `prop.boolean`, `prop.text`, `prop.number`;
- slots: `slot.icon` (more slot kinds when components need them);
- events: `event`;
- constraints: `requireOneOf`, that one of several props is given, and `requires`, that one prop needs another, such as a Button's `iconEnd` its `label`;
- semantics: role and native element.

`InferProps` derives TypeScript types, `toJSONSchema` derives JSON Schema, and `validateProps` is a dependency-free validator that returns structured issues.

## Consequences

- Every contract feature has a defined meaning on every platform. Anything that doesn't fit is deliberately left out.
- Adding a prop kind requires updating the type inference, JSON Schema, validator, CSS emitter, Figma mapping and docs together. That's intentional friction.
- Adapters to Standard Schema or other validators can be added later without changing contracts.
