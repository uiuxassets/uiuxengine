# 0005: Icon references and UI/UX Icons

## Status

Accepted.

## Context

Engine uses UI/UX Icons by default, but the core must stay icon-library agnostic, and icons must be serializable for Figma, specs and agents. UI/UX Icons React components bundle all 9 variants per icon, and the barrel export contains every icon.

## Decision

- The core represents icons as `{ type: "icon", id, variant?, weight? }`.
- The axes are `variant` and `weight`, the words UI/UX Icons uses in its packages, its Figma library and here ([ADR 0053](0053-one-brand-prefix.md#the-icon-words)).
- The defaults are line and regular, as theme tokens `icon.variant` and `icon.weight`.
- In React, developers pass icon components imported per icon. References by id resolve only through an explicit catalog, which the spec runtime also uses. The barrel import is never used.
- In Figma, icon slots are instances of the UI/UX Icons library, swappable through instance-swap properties.
- No dedicated icon integration package until requirements justify it.

## Consequences

- Bundles contain only the icons an application imports.
- Agents can only use icons the host has approved.
- Alternative icon libraries plug in through a resolver in React and need an explicit Figma mapping to sync.
