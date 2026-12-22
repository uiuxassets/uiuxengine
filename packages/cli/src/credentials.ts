import { randomUUID } from "node:crypto";
import { chmodSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, isAbsolute, join } from "node:path";
import { isInBase, isUrl, registryBase } from "./request.ts";

/** The registry `login` signs in to by default, and the only one `UIUXENGINE_TOKEN` is for. */
export const LOGIN_REGISTRY = "https://uiuxengine.com/api/r/";

export const TOKEN_VARIABLE = "UIUXENGINE_TOKEN";

/** Format of `credentials.json`. */
const CREDENTIALS_VERSION = 1;

/** A token and the registry base it may be sent to. */
export interface Credential {
  token: string;
  base: string;
  from: "variable" | "file";
}

/** A token that can go in a header: visible ASCII. */
export const isToken = (value: unknown): value is string =>
  typeof value === "string" && /^[\x21-\x7e]+$/.test(value);

/** Where credentials are kept: in the user's configuration folder, outside every project. */
export function credentialsFile(
  env: NodeJS.ProcessEnv = process.env,
  platform: NodeJS.Platform = process.platform,
): string {
  const set = (value: string | undefined) => (value && isAbsolute(value) ? value : undefined);
  const folder =
    platform === "win32"
      ? env.APPDATA || join(homedir(), "AppData", "Roaming")
      : (set(env.XDG_CONFIG_HOME) ?? join(homedir(), ".config"));
  return join(folder, "uiuxengine", "credentials.json");
}

/** The saved tokens, by registry base. */
export function readCredentials(): Record<string, string> {
  const file = credentialsFile();
  let text: string;
  try {
    text = readFileSync(file, "utf8");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return {};
    throw error;
  }
  try {
    const { credentialsVersion, registries } = JSON.parse(text);
    if (credentialsVersion !== CREDENTIALS_VERSION) throw new Error("another version");
    return Object.fromEntries(
      Object.entries(registries as Record<string, { token: unknown }>).map(([base, { token }]) => {
        if (registryBase(base) !== base || !isToken(token)) throw new Error("not a credential");
        return [base, token];
      }),
    );
  } catch {
    // Its content stays out of the message, since it holds tokens.
    throw new Error(`${file} isn't a credentials file this CLI reads. Delete it and log in again.`);
  }
}

/**
 * Saves a registry's token, or removes it. The new file is complete before it takes the old one's
 * place, and only its owner can read it at any point.
 */
export function saveCredential(base: string, token: string | undefined): void {
  const saved = readCredentials();
  if (token === undefined) delete saved[base];
  else saved[base] = token;
  const registries = Object.fromEntries(
    Object.entries(saved)
      .sort(([a], [b]) => (a < b ? -1 : 1))
      .map(([key, value]) => [key, { token: value }]),
  );
  const file = credentialsFile();
  const folder = dirname(file);
  mkdirSync(folder, { recursive: true, mode: 0o700 });
  chmodSync(folder, 0o700);
  const temporary = `${file}.${randomUUID()}.tmp`;
  try {
    writeFileSync(
      temporary,
      `${JSON.stringify({ credentialsVersion: CREDENTIALS_VERSION, registries }, null, 2)}\n`,
      { mode: 0o600, flag: "wx" },
    );
    renameSync(temporary, file);
  } catch (error) {
    rmSync(temporary, { force: true });
    throw error;
  }
}

/** The token in `UIUXENGINE_TOKEN`, when it is set. */
export function variableToken(): string | undefined {
  const token = process.env[TOKEN_VARIABLE]?.trim();
  if (!token) return undefined;
  if (!isToken(token)) throw new Error(`${TOKEN_VARIABLE} isn't a token.`);
  return token;
}

/**
 * The credential for a URL, if there is one: `UIUXENGINE_TOKEN` below `LOGIN_REGISTRY`, or else the
 * saved one with the longest base the URL is below.
 */
export function findCredential(location: string): Credential | undefined {
  if (!isUrl(location)) return undefined;
  if (isInBase(LOGIN_REGISTRY, location)) {
    const token = variableToken();
    if (token) return { token, base: LOGIN_REGISTRY, from: "variable" };
  }
  const [found] = Object.entries(readCredentials())
    .filter(([base]) => isInBase(base, location))
    .sort(([a], [b]) => b.length - a.length);
  return found && { base: found[0], token: found[1], from: "file" };
}
