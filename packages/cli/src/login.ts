import { spawn } from "node:child_process";
import { hostname } from "node:os";
import { setTimeout as sleep } from "node:timers/promises";
import {
  isToken,
  LOGIN_REGISTRY,
  readCredentials,
  saveCredential,
  TOKEN_VARIABLE,
} from "./credentials.ts";
import {
  checkUrl,
  isInBase,
  printable,
  registryBase,
  request,
  UnreachableError,
} from "./request.ts";

const DEVICE_GRANT = "urn:ietf:params:oauth:grant-type:device_code";
/** RFC 8628: the interval when the registry gives none, and what `slow_down` adds to it. */
const INTERVAL_SECONDS = 5;
/** The longest the CLI waits for an approval, whatever the registry says. */
const MAX_WAIT_SECONDS = 30 * 60;

/** A registry's `auth.json`: where to sign in to it (ADR 0055). */
interface Discovery {
  device_authorization_endpoint: string;
  token_endpoint: string;
  revocation_endpoint: string;
  client_id: string;
}

export interface LoginOptions {
  /** Opens the sign-in page. Without it, the person opens the printed URL. */
  open?: (url: string) => void;
  log?: (line: string) => void;
  /** Waits between polls. Tests replace it. */
  wait?: (seconds: number) => Promise<unknown>;
}

function parse(text: string): Record<string, unknown> {
  try {
    const value = JSON.parse(text);
    return typeof value === "object" && value !== null ? value : {};
  } catch {
    return {};
  }
}

/** What an OAuth error answer says, for a person. */
function reason({ error, error_description, message }: Record<string, unknown>, status: number) {
  const said = [error_description, message, error].find((value) => typeof value === "string");
  return said ? printable(said as string) : `it answered ${status}`;
}

async function discover(base: string): Promise<Discovery> {
  const location = `${base}auth.json`;
  const { status, text } = await request(location, { base });
  if (status === 404) throw new Error("This registry doesn't offer sign-in.");
  if (status !== 200) throw new Error(`${location} answered ${status}.`);
  const found = parse(text);
  for (const field of [
    "device_authorization_endpoint",
    "token_endpoint",
    "revocation_endpoint",
  ] as const) {
    const endpoint = found[field];
    if (typeof endpoint !== "string" || !isInBase(base, endpoint)) {
      throw new Error(`${location} names a ${field} that isn't inside the registry.`);
    }
  }
  if (typeof found.client_id !== "string") throw new Error(`${location} names no client_id.`);
  return found as unknown as Discovery;
}

/** The page to approve on, which must be the registry's own, since the CLI opens it. */
function verificationUrl(base: string, value: unknown): string {
  if (typeof value === "string" && URL.canParse(value)) {
    const url = new URL(value);
    if (url.origin === new URL(base).origin && !url.username && !url.password) {
      checkUrl(url.href);
      return url.href;
    }
  }
  throw new Error(
    "The registry's sign-in page isn't on the registry's own site, so login stopped.",
  );
}

function seconds(value: unknown, fallback: number): number {
  return typeof value === "number" && value > 0 ? value : fallback;
}

async function poll(
  base: string,
  auth: Discovery,
  code: Record<string, unknown>,
  wait: (seconds: number) => Promise<unknown>,
): Promise<string> {
  let interval = seconds(code.interval, INTERVAL_SECONDS);
  let left = Math.min(seconds(code.expires_in, MAX_WAIT_SECONDS), MAX_WAIT_SECONDS);
  while (left > 0) {
    await wait(interval);
    left -= interval;
    let answer: { status: number; text: string };
    try {
      answer = await request(auth.token_endpoint, {
        base,
        form: {
          grant_type: DEVICE_GRANT,
          device_code: String(code.device_code),
          client_id: auth.client_id,
          device_name: hostname().replace(/\.local$/, ""),
        },
      });
    } catch (error) {
      if (!(error instanceof UnreachableError)) throw error;
      interval += INTERVAL_SECONDS;
      continue;
    }
    const body = parse(answer.text);
    if (answer.status === 200) {
      const bearer = String(body.token_type).toLowerCase() === "bearer";
      if (!bearer || !isToken(body.access_token)) {
        throw new Error("The registry answered with no token the CLI can use.");
      }
      return body.access_token;
    }
    if (body.error === "authorization_pending") continue;
    if (body.error === "slow_down" || answer.status === 429 || answer.status >= 500) {
      interval += INTERVAL_SECONDS;
    } else if (body.error === "access_denied") {
      throw new Error("The sign-in was denied.");
    } else if (body.error === "expired_token") {
      break;
    } else {
      throw new Error(`The sign-in failed: ${reason(body, answer.status)}.`);
    }
  }
  throw new Error("The code expired before it was approved. Run login again.");
}

async function revoke(base: string, auth: Discovery, token: string): Promise<void> {
  const { status } = await request(auth.revocation_endpoint, {
    base,
    form: { token, client_id: auth.client_id },
  });
  if (status !== 200) throw new Error(`${auth.revocation_endpoint} answered ${status}.`);
}

/** Signs in to a registry with a device authorization (RFC 8628), and saves its token. */
export async function login(
  registry: string = LOGIN_REGISTRY,
  { open, log = console.log, wait = (s) => sleep(s * 1000) }: LoginOptions = {},
): Promise<void> {
  const base = registryBase(registry);
  // Read first, so a file the CLI can't use stops the login before anyone approves it.
  const previous = readCredentials()[base];
  const auth = await discover(base);
  const { status, text } = await request(auth.device_authorization_endpoint, {
    base,
    form: { client_id: auth.client_id },
  });
  const code = parse(text);
  if (status !== 200) throw new Error(`The sign-in failed: ${reason(code, status)}.`);
  if (typeof code.device_code !== "string" || typeof code.user_code !== "string") {
    throw new Error("The registry answered with no code to approve.");
  }
  const page = verificationUrl(base, code.verification_uri);
  const complete =
    code.verification_uri_complete === undefined
      ? page
      : verificationUrl(base, code.verification_uri_complete);

  log(`To sign in to ${base}, open this page and approve the code ${printable(code.user_code)}:`);
  log(`  ${complete}`);
  open?.(complete);
  log("Waiting for the approval…");

  const token = await poll(base, auth, code, wait);
  try {
    saveCredential(base, token);
  } catch (error) {
    await revoke(base, auth, token).catch(() => {});
    throw error;
  }
  if (previous !== undefined) await revoke(base, auth, previous).catch(() => {});
  log(`Signed in to ${base}`);
  if (base === LOGIN_REGISTRY && process.env[TOKEN_VARIABLE]) {
    log(`${TOKEN_VARIABLE} is set, and the CLI uses it instead of this sign-in.`);
  }
}

/** Revokes a registry's saved token, and deletes it whether or not that worked. */
export async function logout(
  registry: string = LOGIN_REGISTRY,
  { log = console.log }: Pick<LoginOptions, "log"> = {},
): Promise<void> {
  const base = registryBase(registry);
  const token = readCredentials()[base];
  if (token === undefined) log(`You aren't signed in to ${base}`);
  else {
    let problem: string | undefined;
    try {
      await revoke(base, await discover(base), token);
    } catch (error) {
      problem = error instanceof Error ? error.message : String(error);
    }
    saveCredential(base, undefined);
    log(`Signed out of ${base}`);
    if (problem !== undefined) {
      log(
        `The token was deleted here but not revoked: ${problem} It works until it expires, or until you revoke it on the registry's account page.`,
      );
    }
  }
  if (base === LOGIN_REGISTRY && process.env[TOKEN_VARIABLE]) {
    log(`${TOKEN_VARIABLE} is still set, and the CLI still uses it.`);
  }
}

/** The command that opens a URL in the default browser. None of them goes through a shell. */
export function browserCommand(url: string, platform: NodeJS.Platform): [string, string[]] {
  if (platform === "darwin") return ["open", [url]];
  // `cmd /c start` would read characters such as & in the URL as its own.
  if (platform === "win32") return ["rundll32", ["url.dll,FileProtocolHandler", url]];
  return ["xdg-open", [url]];
}

/** Opens a page if it can. The URL is printed too, so a failure is ignored. */
export function openBrowser(url: string): void {
  const [command, args] = browserCommand(url, process.platform);
  const child = spawn(command, args, { detached: true, stdio: "ignore" });
  child.on("error", () => {});
  child.unref();
}

/** Whether `login` opens the browser: for a person at a terminal who didn't pass `--no-browser`. */
export function opensBrowser(
  noBrowser: boolean | undefined,
  terminal: boolean,
  env: NodeJS.ProcessEnv = process.env,
): boolean {
  return !noBrowser && terminal && !env.CI;
}
