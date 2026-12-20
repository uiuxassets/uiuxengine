# @uiuxengine/figma

UI/UX Engine's Figma planner. It turns a manifest into the state a Figma file should have (`planSync`), compares that state with a normalized snapshot of a file (`diffSync`, `summarize`, `unverifiedChanges`), and holds the plan and snapshot types that an applier reads a file into. It makes no Figma API calls and uses no Figma types.

It is **unstable**. Its API can change in any release, so a consumer depends on the exact version, never a range ([ADR 0052](https://github.com/uiuxassets/uiuxengine/blob/main/docs/adr/0052-figma-planner-package.md)).

- `@uiuxengine/figma`: the planner, the diff, the icon key types and `readImportedFile` for bundle files.
- `@uiuxengine/figma/testing`: for a plugin's tests and self-test. `appliedSnapshot` is a snapshot of a file in which a plan was applied. `fixtureRevisions`, `fixtureTokenFile` and the constants beside them are the Engine's test fixtures as data, in three revisions that rename one of everything.

Its tests are the Engine's Figma checks: conformance, identity, overrides, bundles and access ([CONVENTIONS.md](https://github.com/uiuxassets/uiuxengine/blob/main/docs/CONVENTIONS.md)).
