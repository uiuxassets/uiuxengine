# Pro

Pro is the planned commercial part of UI/UX Engine: an annual membership that adds what a project needs beyond the open-source foundation, starting with Figma sync of your own design system. It's planned, not available yet.

## What stays free

Under the MIT license, with no account:

- the packages, the CLI, the MCP server, the registry format, and the standard components and blocks;
- customizing in code: token overrides, component entries and your own components;
- this site and its workbench, exporting `engine.tokens.json` included;
- the official Figma library, with the Engine's own components and variables, once it's published.

Everything already released stays MIT, in every version that published it.

## What Pro will include

- **Figma sync of your project's own design system,** planned as the first capability. Its exact scope isn't decided yet.
- **A multi-panel workspace,** planned as the first Pro block.
- **Later, possibly:** advanced components and application blocks, such as a data explorer.

## The same architecture

A Pro block is a block: a contract, a design and React source, with the same tokens, themes, density, icons, Figma sync and specs as everything else. It's built on the public packages only, so nothing it needs is privileged, and the CLI installs and upgrades it the same way, with the same lockfile. Once downloaded, the source is yours to edit and works offline, with no runtime license checks.

Pro components and blocks will appear in this site's own lists, with a Pro badge and a preview. An account will be needed only for Pro: to see and install Pro source, and for Figma sync. Pro source will come from a registry that checks access, never from this site's build or the open-source repository.

## The membership

Pro will be an annual membership, for one person or for a team. When it ends, you keep the source you've installed, to use, change and ship, and the Figma assets you've generated, and your application keeps working with no service or license check. New items, new versions and sync need an active membership. The license terms aren't written yet.

## Status

Pro isn't for sale yet, and there are no accounts or purchases. It becomes available when it's ready, and this page will then say what a membership includes. See the [roadmap](https://github.com/uiuxassets/uiuxengine/blob/main/docs/ROADMAP.md) and the [changelog](/changelog/).

Questions about Pro: [hello@uiuxengine.com](mailto:hello@uiuxengine.com).
