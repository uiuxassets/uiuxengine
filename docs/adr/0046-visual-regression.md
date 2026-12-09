# 0046: Visual regression

## Status

Proposed, for Milestone 9. Its references are made by the Screenshots workflow on CI, so they arrive in the pull request that adds this record.

## Context

The conformance suites check what a component's CSS computes: each part's fill, color and span, in both themes, and the classes and data attributes a preview case forces ([CONVENTIONS.md](../CONVENTIONS.md#tests)). They don't check what is drawn. A change can keep every computed value and still move a glyph, clip a focus ring or overlap two regions. 0.5.1 showed one: at 1280 by 720 the docked bottom panel covered the stage, and only an axe rule about target size happened to notice ([RELEASING.md](../RELEASING.md)).

Milestone 9 adds designs and a resizable shell, so each group needs a way to see what changed, and review needs to see it too.

Pixels differ between operating systems, mostly in how text is rasterized, so a reference is only valid on the system it was made on.

## Decision

**The tool.** `toMatchScreenshot` in Vitest browser mode, with Playwright and pixelmatch, which the repository already has. No dependency is added.

**Where it runs.** Chromium on Linux only, in the `visual` job of `ci.yml` on `ubuntu-24.04`. The image is pinned because a newer one can render text differently. The suites skip on any other platform, so a run on macOS passes without comparing anything. The release gate requires the `visual` job as well as `check`.

**What it covers.** The matrix is small on purpose, 28 images today:

- every shipped component's preview cases in one grid per image, in both themes at the standard density (`packages/react/visual/`);
- the same component's resting cases at compact density, in the light theme;
- the site built as a preview: the Button workbench page at the wide, medium and narrow tiers ([ADR 0044](0044-application-shell.md)), and the token editor at the wide tier (`apps/site/visual/`).

A new component adds three images. A group's acceptance includes the images for its new preview cases.

**Deterministic by construction.**

- A fixed viewport for each image.
- Fonts loaded before capture. The site's pages also finish hydrating first.
- Reduced motion, animations disabled at capture, and the caret hidden.
- Icons in the component grids are a fixed square, so a UI/UX Icons release doesn't change them. The site shows real icons from its pinned version.
- The site's status bar prints the Engine version, which every release changes, so the test replaces it with a fixed text.
- An image must match exactly, to pixelmatch's default color threshold.

**How references change.** Never in a normal run. The config sets `update: "none"`, so a missing reference fails and a mismatch fails, and neither writes into `__screenshots__/`. The failing images go to `.vitest/attachments/`, which CI uploads as the `visual-diffs` artifact.

Only `pnpm test:visual --update` writes references, and it is meant to run in the Screenshots workflow (`.github/workflows/screenshots.yml`). A maintainer starts it on a branch, downloads the `visual-references` artifact, looks at every image, and commits the ones that are right in a pull request, where review sees each image's diff. The workflow commits nothing itself.

**What it doesn't cover.** Firefox and WebKit, forced colors, real pointer hover, and Figma. The conformance suites and the site's tests cover behavior in all three engines, and the Figma planner has its own identity baseline.

## Consequences

- A contributor on macOS can't compare images locally. They rely on CI, and make references through the workflow.
- A deliberate visual change takes one more step: run the workflow and commit its images with the change.
- A text-rendering change in the pinned image, or a Chromium update through Playwright, can change every image at once. That shows up as one pull request that updates references and changes nothing else.
- The matrix grows by three images per component. If it grows past what review can read, the grids split by variant before more views are added.
