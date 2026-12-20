# 0006: DTCG tokens as CSS variables

## Status

Accepted

## Context

Tokens must drive CSS, Figma variables and external tooling, with themes and density as modes. The Design Tokens Community Group format is the emerging interchange standard. Figma variables hold only colors, numbers, strings and booleans.

## Decision

- Tokens are authored in TypeScript, in DTCG shape, with helpers for colors and dimensions.
- Three collections: `primitives` (one mode), `theme` (light, dark) and `density` (compact, standard, comfortable). Every mode of a collection defines the same tokens.
- Only types that map to Figma variables are allowed. Composite tokens wait until they are needed and will map to Figma styles.
- Output: `tokens.css` with `--uiux-*` variables selected by `data-uiux-theme` and `data-uiux-density`, one DTCG JSON file per collection mode, and the token section of the manifest.
- No Style Dictionary for now. The emitters are small and owned.

## Consequences

- CSS works without any build tool or framework, and Tailwind is optional.
- Figma variables, CSS variables and DTCG files share token paths. Figma variables carry the CSS variable as web code syntax.
- Revisit Style Dictionary or the DTCG resolver format when tokens need more platforms.
