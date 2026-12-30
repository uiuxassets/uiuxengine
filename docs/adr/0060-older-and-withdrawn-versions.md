# 0060: Older and withdrawn versions

## Status

Accepted. It completes the upgrade of [ADR 0016](0016-blocks.md) for a registry that stops offering a version.

## Context

A registry can find a serious problem in a version it has published, and stop offering it. Its newest version is then older than what some projects have installed. `upgrade` took whatever the registry offered, so it replaced the newer files with older ones and said "Upgraded". A person who has the version also had no way to learn that it was withdrawn.

A registry may also serve each version at an address of its own, for a project that needs exactly that one.

## Decision

- **`upgrade` never goes back on its own.** When the registry offers an older version than the installed one, it changes nothing, says which version is installed and which is offered, and exits with 0. `--allow-older` installs the older one, with the same three-way comparison as any upgrade.
- **This comes before the other checks,** so an older version that doesn't fit the project's Engine isn't an error.
- **The MCP server follows the same rule:** `upgradeAvailable` is false for an older version.
- **An exact version is at `<registry>/<name>/<version>.json`,** by convention. After a 401 there, the CLI names the registry's own address to sign in to.
- **A withdrawn version** is served with the header `x-uiux-withdrawn`, whose value is the date in ISO 8601. The CLI installs it, since the registry chose to serve it, and warns. A registry that wants to stop it answers with an error instead.

Rejected:

- **A field in the item.** An item is content with a hash, and it doesn't change after it is published. Being withdrawn is something the registry says about it later.
- **An error when the registry offers an older version.** Nothing is wrong with the project, and a script that upgrades every block would fail.

## Consequences

- A project keeps a withdrawn version until the registry offers a newer one, or until someone goes back on purpose.
- Versions that aren't `major.minor.patch` can't be compared, so for them `upgrade` takes what the registry offers.
- A registry of files on disk can't say that a version is withdrawn.
