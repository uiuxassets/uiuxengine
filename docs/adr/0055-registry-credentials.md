# 0055: Signing in to a registry

## Status

Accepted. It extends the CLI and lockfile of [ADR 0017](0017-registry-items.md) and the registry of [ADR 0022](0022-native-registry-format.md).

## Context

The CLI reads registries without credentials, so a registry that checks who may download an item can't be used with it. Pro's items come from such a registry ([ADR 0051](0051-license-and-commercial-boundaries.md)), and so may anyone's private one. A token in the item's URL isn't an answer, since the lockfile records the URL and is committed.

Two facts shape the design:

- **One origin can serve several registries.** `https://uiuxengine.com/r/` is public and `https://uiuxengine.com/api/r/` isn't. A credential scoped to the origin would go to both.
- **A project's files aren't always the person's own.** A cloned project's config and lockfile name registries, and shouldn't be able to choose where a person's secrets go.

## Decision

The CLI signs in to any registry that offers it, with `uiuxengine login [registry]` and `uiuxengine logout [registry]`. Nothing in it is specific to Pro.

### The scope: a registry's base URL

- **A credential belongs to a base URL,** normalized: a lowercase scheme and host, no default port, no query or fragment, and a trailing slash.
- **A URL is inside a base** when it has the same origin and its path starts with the base's. `/api/r/button.json` is inside `/api/r/`; `/r/button.json` and `/api/rx/button.json` aren't.
- **The credential is looked up for, and sent to, URLs inside its base only.** When bases nest, the longest one applies.

### `auth.json`

A registry that offers sign-in publishes `auth.json` beside `registry.json`, without asking for a credential:

```json
{
  "device_authorization_endpoint": "https://example.com/r/device/code",
  "token_endpoint": "https://example.com/r/device/token",
  "revocation_endpoint": "https://example.com/r/device/revoke",
  "client_id": "uiuxengine-cli"
}
```

- **The names are those of OAuth's server metadata** (RFC 8414), and all four are required.
- **Every endpoint is inside the base,** or the CLI refuses the file.
- **The endpoints follow the standards:** RFC 8628 for the device authorization and its polling, RFC 7009 for the revocation, with form bodies. The token request also sends `device_name`, the computer's name, so a person can tell their devices apart on the registry's account page. A registry may ignore it.

An item can't be named `registry`, `agents` or `auth`, since its file would take the place of one of the registry's own. The CLI checks this, not the released JSON Schema, which doesn't change.

### Every request

All requests to a registry go through one function, with these rules for each hop, checked before it is requested:

- HTTPS, or HTTP to this machine;
- one 30-second limit for the whole request, and 5 MB for the answer;
- **discovery and requests with a credential** follow at most 3 redirects, all inside the base;
- **a request without a credential** may be redirected to another host, such as a CDN;
- **a POST** follows no redirect.

### Login

- **It prints the page and the code,** and opens the page in the browser, unless `--no-browser` is passed, `CI` is set or the output isn't a terminal.
- **The page must be on the registry's origin,** over HTTPS or on this machine. Otherwise the login stops, and the page is neither printed nor opened.
- **The browser is started without a shell:** `open`, `xdg-open`, or `rundll32 url.dll,FileProtocolHandler` on Windows, where `cmd /c start` would read characters in the URL as its own. A failure is ignored, since the page is printed.
- **Text from the registry** is printed without control characters.

### Where a credential is kept

- **In `credentials.json`,** in `%APPDATA%\uiuxengine` on Windows, and elsewhere in `$XDG_CONFIG_HOME/uiuxengine`, or `~/.config/uiuxengine`. Never in the project.
- **Readable by its owner only:** the folder is mode 0700 and the file 0600. On Windows, the user profile's permissions protect them.
- **Versioned,** with `credentialsVersion`, and keyed by base URL.
- **Written atomically:** a new file in the same folder takes the old one's place.
- A file the CLI can't read stops the command, which says to delete it. The message never shows its content.

### `UIUXENGINE_TOKEN`

- **It comes before the file, for `https://uiuxengine.com/api/r/` only.** It is how CI signs in.
- **No project setting names an environment variable.** A cloned project could otherwise name any secret in the environment and a registry of its own to send it to. CI for other registries waits for a need ([GAPS.md](../GAPS.md)).

### The lifecycle

- **Expiry is the registry's.** The CLI stores no expiry date. A registry may extend a token when it is used.
- **A 401** has one message for a missing, expired or revoked credential, naming the login command. For `UIUXENGINE_TOKEN` it says that the variable's token was refused.
- **A 403** shows the registry's `error` text.
- **Logging in again** saves the new token, then revokes the old one if it can.
- **Logging out** revokes the token, then deletes it here even when the registry refuses or can't be reached, and says that it wasn't revoked.

### The lockfile

`add` and `upgrade` refuse an item URL with a user name or password, or with a query parameter whose name has a word such as `token`, `key`, `secret` or `signature` in it. They check before any request or write, and the message doesn't repeat the URL's secret.

### The MCP server

It is unchanged: it never reads the credentials file or the variable, and sends no credential ([ADR 0018](0018-agent-access.md)). An agent runs `uiuxengine add`, and the CLI holds the credential.

## Compatibility

Public registries work as before, including those that redirect to another host. An item URL with a token in its query, which worked, is now refused. `readItem` takes an optional credential, which only `add` and `upgrade` pass.

## Consequences

- Anyone can host a registry with sign-in, with three standard endpoints and a JSON file.
- No secret needs to be in a project, a lockfile or a URL.
- The token is in a file, not the system's keychain, which would need a dependency for each platform. A program running as the person can read it, as it can npm's.
- There are no refresh tokens. A registry that wants short sessions makes people log in again.
