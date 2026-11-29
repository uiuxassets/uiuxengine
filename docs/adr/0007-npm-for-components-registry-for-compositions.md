# 0007: npm for components, registry for compositions

## Status

Accepted. The Empty State ships as a registry item that the Engine CLI installs, and the Button stays an npm component ([ADR 0016](0016-blocks.md), [ADR 0017](0017-registry-items.md)). The registry format is the Engine's own since [ADR 0022](0022-native-registry-format.md).

## Context

Copying components into projects, as shadcn does, gives ownership but breaks the guarantee that code, contract and Figma stay identical. Engine's value depends on that guarantee for foundational components, while blocks and templates are meant to be edited.

## Decision

- Foundational packages and components ship through npm under `@uiuxengine/*` and are customized through tokens, themes and platform CSS.
- Blocks, workspaces, templates and examples ship as source through a registry. They import the npm components.
- Free and premium items share one registry format, compatible with the shadcn registry item schema where practical.
- An explicit "eject" for foundational components may come later.

## Consequences

- `cli add button` is not the default path. `cli add data-explorer` is.
- Registry items must declare the npm dependencies they need separately from the files they copy.
- Premium access is enforced by the registry server, and downloaded code works offline.
