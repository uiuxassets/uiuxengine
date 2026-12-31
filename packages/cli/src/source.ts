import { readFileSync } from "node:fs";
import { isAbsolute, join, relative, resolve, sep } from "node:path";
import { COMPONENT_ID_PATTERN } from "@uiuxengine/core";
import { AGENT_INDEX_VERSION, type AgentIndex } from "./agents.ts";
import { type Credential, LOGIN_REGISTRY, TOKEN_VARIABLE } from "./credentials.ts";
import { checkIndex, checkItem, ITEM_NAME_PATTERN } from "./item-check.ts";
import type { RegistryIndex, RegistryItem } from "./registry-item.ts";
import { isInBase, isUrl, printable, request } from "./request.ts";

/** The Engine's hosted registry. `/r/` serves the latest release. */
export const ENGINE_REGISTRY = "https://uiuxengine.com/r";

/**
 * The registry snapshot an Engine release made (ADR 0020). It never changes, so a project reads
 * the items made for the Engine it has installed.
 */
export function releaseRegistry(version: string): string {
  return `${ENGINE_REGISTRY}/v/${version}`;
}

/**
 * Where an item is: `ref` itself when it is a URL or a `.json` path, or else `<registry>/<ref>.json`.
 * Relative paths are relative to the project.
 */
export function itemLocation(root: string, ref: string, registry: string | undefined): string {
  if (isUrl(ref) || ref.endsWith(".json")) return isUrl(ref) ? ref : resolve(root, ref);
  if (!ITEM_NAME_PATTERN.test(ref)) {
    throw new Error(`"${ref}" isn't an item name, a URL or a path to a .json file.`);
  }
  if (!registry) {
    throw new Error(
      `Where is "${ref}"? Pass --registry with a folder or URL, or set registry in uiuxengine.config.ts.`,
    );
  }
  if (isUrl(registry)) return `${registry.replace(/\/$/, "")}/${ref}.json`;
  return join(resolve(root, registry), `${ref}.json`);
}

/** How the lockfile records a location: URLs as they are, paths relative to the project. */
export function sourceOf(root: string, location: string): string {
  if (isUrl(location) || !isAbsolute(location)) return location;
  return relative(root, location).split(sep).join("/");
}

/** Words that name a credential in a query parameter, such as `access_token` or `X-Amz-Signature`. */
const CREDENTIAL_WORDS = new Set([
  "apikey",
  "auth",
  "credential",
  "key",
  "password",
  "secret",
  "sig",
  "signature",
  "token",
]);

/**
 * Refuses a URL that carries a credential, since the lockfile records where an item came from and
 * is committed. Runs before anything is requested or written.
 */
export function checkSource(location: string): void {
  if (!isUrl(location) || !URL.canParse(location)) return;
  const url = new URL(location);
  const words = (name: string) =>
    name
      .replace(/([a-z])([A-Z])/g, "$1-$2")
      .toLowerCase()
      .split(/[^a-z]+/);
  const found =
    url.username || url.password
      ? "a user name or password"
      : [...url.searchParams.keys()].some((name) =>
            words(name).some((word) => CREDENTIAL_WORDS.has(word)),
          )
        ? "a query parameter that looks like a credential"
        : undefined;
  if (found) {
    throw new Error(
      `The item's URL on ${url.host} has ${found}, which uiuxengine.lock.json would record. Use a URL without it, and npx @uiuxengine/cli login if the registry needs you to sign in.`,
    );
  }
}

/** The command that signs in to the registry an item's URL is in. */
function loginCommand(location: string): string {
  if (isInBase(LOGIN_REGISTRY, location)) return "npx @uiuxengine/cli login";
  // An exact version is one level deeper, at `<registry>/<name>/<version>.json` (ADR 0060).
  const folder = new URL(
    /\/[^/]+\/\d+\.\d+\.\d+\.json$/.test(new URL(location).pathname) ? ".." : ".",
    location,
  );
  const registry = `${folder.origin}${folder.pathname}`;
  // The URL can come from a lockfile, so nothing in it that a shell reads goes into a command.
  return `npx @uiuxengine/cli login ${/^[\w.:/~%-]+$/.test(registry) ? registry : "<registry>"}`;
}

/** Why a registry refused an item, for the answers that are about the person's credential. */
function refusal(
  location: string,
  status: number,
  text: string,
  credential: Credential | undefined,
): string | undefined {
  if (status === 401) {
    return credential?.from === "variable"
      ? `${location} refused the token in ${TOKEN_VARIABLE}. It may have expired or been revoked.`
      : `${location} needs you to sign in. Run ${loginCommand(location)}.`;
  }
  if (status === 403) {
    try {
      const { error } = JSON.parse(text);
      if (typeof error === "string") return `${location} was refused: ${printable(error)}`;
    } catch {
      // Not the registry's own answer.
    }
  }
  return undefined;
}

/** The header a registry answers with for a version it has withdrawn, with the date (ADR 0060). */
const WITHDRAWN_HEADER = "x-uiux-withdrawn";

interface Answer {
  text: string;
  withdrawn?: string;
}

async function readAnswer(location: string, credential?: Credential): Promise<Answer> {
  if (!isUrl(location)) return { text: readFileSync(location, "utf8") };
  const { status, text, headers } = await request(
    location,
    credential ? { base: credential.base, token: credential.token } : {},
  );
  if (status < 200 || status > 299) {
    throw new Error(
      refusal(location, status, text, credential) ?? `${location} answered ${status}.`,
    );
  }
  const withdrawn = headers.get(WITHDRAWN_HEADER);
  return { text, ...(withdrawn === null ? {} : { withdrawn: printable(withdrawn) }) };
}

function parseJson(text: string, location: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    throw new Error(`${location} isn't valid JSON.`);
  }
}

async function readJson(location: string): Promise<unknown> {
  return parseJson((await readAnswer(location)).text, location);
}

/** Reads a registry's `registry.json` from its folder, relative to the project, or URL. */
export async function readRegistryIndex(root: string, registry: string): Promise<RegistryIndex> {
  const location = isUrl(registry)
    ? `${registry.replace(/\/$/, "")}/registry.json`
    : join(resolve(root, registry), "registry.json");
  return checkIndex(await readJson(location), location);
}

/** An agent index beside a registry's own index, or undefined when it has none this CLI can read. */
async function readAgentIndex(
  root: string,
  registry: string,
  file: string,
): Promise<AgentIndex | undefined> {
  const location = isUrl(registry)
    ? `${registry.replace(/\/$/, "")}/${file}`
    : join(resolve(root, registry), file);
  let value: unknown;
  try {
    value = await readJson(location);
  } catch {
    return undefined;
  }
  const index = value as Partial<AgentIndex> | null;
  if (index?.agentIndexVersion !== AGENT_INDEX_VERSION || !Array.isArray(index.definitions)) {
    return undefined;
  }
  return {
    ...(index as AgentIndex),
    definitions: index.definitions.filter(
      (definition) =>
        typeof definition?.id === "string" && COMPONENT_ID_PATTERN.test(definition.id),
    ),
  };
}

/** A registry's agent index, which describes the items it serves. */
export function readRegistryAgents(root: string, registry: string) {
  return readAgentIndex(root, registry, "agents.json");
}

/**
 * What a registry says exists elsewhere: definitions another registry serves, each with the
 * command that installs it from there (ADR 0059). Optional, and read without a credential.
 */
export function readRegistryCatalogue(root: string, registry: string) {
  return readAgentIndex(root, registry, "catalogue.json");
}

/** An item as its registry offers it. */
export interface Offer {
  item: RegistryItem;
  /** What the registry says about when it withdrew this version, if it did. */
  withdrawn?: string;
}

/**
 * Reads an item from a path or an HTTP URL, and checks all of it before anything uses it. Only
 * `add` and `upgrade` pass a credential, so nothing else sends one (ADR 0055).
 */
export async function readOffer(location: string, credential?: Credential): Promise<Offer> {
  const { text, ...notice } = await readAnswer(location, credential);
  return { item: checkItem(parseJson(text, location), location), ...notice };
}

export async function readItem(location: string, credential?: Credential): Promise<RegistryItem> {
  return (await readOffer(location, credential)).item;
}
