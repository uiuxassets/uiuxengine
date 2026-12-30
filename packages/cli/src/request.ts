/** Registries answer within this time. */
const TIMEOUT_MS = 30_000;
/** The largest answer the CLI reads. */
const MAX_BYTES = 5_000_000;
/** Redirects followed inside a registry's base, and otherwise. The second is `fetch`'s own limit. */
const REDIRECTS = { inside: 3, anywhere: 20 };
const REDIRECT_STATUSES = new Set([301, 302, 303, 307, 308]);
const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);

export const isUrl = (location: string) => /^https?:\/\//i.test(location);

/** Remote registries use HTTPS, except on this machine. */
export function checkUrl(location: string): void {
  const url = new URL(location);
  if (url.protocol !== "https:" && !(url.protocol === "http:" && LOCAL_HOSTS.has(url.hostname))) {
    throw new Error(`${location} isn't HTTPS. Registries on other machines must use HTTPS.`);
  }
}

/**
 * A registry's base URL, the scope of its credential (ADR 0055): no query or fragment, and a
 * trailing slash. `URL` already lowercases the scheme and host and drops the default port.
 */
export function registryBase(registry: string): string {
  if (!isUrl(registry) || !URL.canParse(registry)) {
    throw new Error(`"${registry}" isn't a registry's URL.`);
  }
  const url = new URL(registry);
  if (url.username || url.password) {
    throw new Error("A registry's URL can't have a user name or password in it.");
  }
  url.search = "";
  url.hash = "";
  if (!url.pathname.endsWith("/")) url.pathname += "/";
  checkUrl(url.href);
  return url.href;
}

/** Whether a URL is below a registry's base: `/api/r/x.json` is inside `/api/r/`, `/api/rx` isn't. */
export function isInBase(base: string, location: string): boolean {
  if (!isUrl(location) || !URL.canParse(location)) return false;
  const [scope, url] = [new URL(base), new URL(location)];
  if (url.username || url.password) return false;
  return url.origin === scope.origin && url.pathname.startsWith(scope.pathname);
}

/** Text from a registry, safe to print: one line, no control characters, not too long. */
export function printable(text: string): string {
  return text
    .replace(/[\s\p{Cc}\p{Cf}]+/gu, " ")
    .trim()
    .slice(0, 300);
}

/** The registry couldn't be reached, or didn't answer in time. Trying again may work. */
export class UnreachableError extends Error {}

export interface RequestOptions {
  /** Keeps the request, and any redirect, inside this registry base. Required with `token`. */
  base?: string;
  /** Sent as an `Authorization: Bearer` header, on every hop, all of which are inside `base`. */
  token?: string;
  /** Sent as a form in a POST, which follows no redirect. */
  form?: Record<string, string>;
}

/**
 * Every request the CLI makes to a registry (ADR 0055). Each hop is checked before it is requested,
 * so nothing is sent to a URL the rules refuse.
 */
export async function request(
  location: string,
  { base, token, form }: RequestOptions = {},
): Promise<{ status: number; text: string; headers: Headers }> {
  if (token !== undefined && base === undefined) throw new Error("A credential needs its base.");
  const signal = AbortSignal.timeout(TIMEOUT_MS);
  const reach = async <T>(answer: Promise<T>): Promise<T> => {
    try {
      return await answer;
    } catch (error) {
      const timedOut = error instanceof Error && error.name === "TimeoutError";
      throw new UnreachableError(
        `${form ? "Sending to" : "Reading"} ${location} ${timedOut ? "timed out" : "failed"}.`,
      );
    }
  };
  const limit = base === undefined ? REDIRECTS.anywhere : REDIRECTS.inside;
  let url = location;
  for (let hops = 0; ; hops++) {
    checkUrl(url);
    if (base !== undefined && !isInBase(base, url)) {
      throw new Error(
        hops === 0
          ? `${location} is outside the registry ${base}`
          : `${location} redirects outside the registry, to ${new URL(url).origin}. Nothing was sent there.`,
      );
    }
    const response = await reach(
      fetch(url, {
        redirect: "manual",
        signal,
        ...(token === undefined ? {} : { headers: { authorization: `Bearer ${token}` } }),
        ...(form ? { method: "POST", body: new URLSearchParams(form) } : {}),
      }),
    );
    const next = REDIRECT_STATUSES.has(response.status) && response.headers.get("location");
    if (next) {
      await response.body?.cancel();
      if (form) throw new Error(`${location} redirects, which a sign-in request doesn't follow.`);
      if (hops === limit) throw new Error(`${location} redirects too many times.`);
      if (!URL.canParse(next, url))
        throw new Error(`${location} redirects to something that isn't a URL.`);
      url = new URL(next, url).href;
      continue;
    }
    if (Number(response.headers.get("content-length") ?? 0) > MAX_BYTES) {
      await response.body?.cancel();
      throw new Error(`${location} is larger than ${MAX_BYTES} bytes.`);
    }
    const text = await reach(response.text());
    if (text.length > MAX_BYTES) throw new Error(`${location} is larger than ${MAX_BYTES} bytes.`);
    return { status: response.status, text, headers: response.headers };
  }
}
