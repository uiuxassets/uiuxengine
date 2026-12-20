# @uiuxengine/figma

UI/UX Engine's Figma planner. It turns a manifest into the state a Figma file should have (`planSync`), compares that state with a normalized snapshot of a file (`diffSync`, `summarize`, `unverifiedChanges`), and holds the plan and snapshot types that an applier reads a file into. It makes no Figma API calls and uses no Figma types.

It is **unstable**. Its API can change in any release, and a consumer pins the exact version ([ADR 0052](../../docs/adr/0052-figma-planner-package.md)). It isn't published yet.

- `@uiuxengine/figma`: the planner, the diff, the icon key types and `readImportedFile` for bundle files.
- `@uiuxengine/figma/testing`: `appliedSnapshot`, a snapshot of a file in which a plan was applied.

Its tests are the Engine's Figma checks: conformance, identity, overrides, bundles and access ([CONVENTIONS.md](../../docs/CONVENTIONS.md)).
