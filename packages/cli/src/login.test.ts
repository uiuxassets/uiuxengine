import { execFile } from "node:child_process";
import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { createServer, type IncomingHttpHeaders, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { buttonContract, buttonDesign } from "@uiuxengine/components";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ResolvedConfig } from "./config.ts";
import {
  credentialsFile,
  findCredential,
  LOGIN_REGISTRY,
  readCredentials,
  saveCredential,
} from "./credentials.ts";
import { add, upgrade } from "./install.ts";
import { readLockfile } from "./lockfile.ts";
import { browserCommand, login, logout, opensBrowser } from "./login.ts";
import { buildRegistryItem } from "./registry-item.ts";
import { isInBase, registryBase, request } from "./request.ts";

interface Seen {
  method: string;
  url: string;
  headers: IncomingHttpHeaders;
  form: Record<string, string>;
}
interface Answer {
  status?: number;
  body?: unknown;
  headers?: Record<string, string>;
}

/** A registry at `/api/r/` that asks for a sign-in, beside a public one at `/r/`. */
let server: Server;
let origin: string;
let base: string;
let seen: Seen[];
/** Answers that replace the registry's own, by path. A list is used up in order. */
let answers: Record<string, Answer | Answer[]>;
let root: string;
let log: string[];

const config: ResolvedConfig = {
  blocks: "src/blocks",
  output: "src/uiuxengine",
  registry: undefined,
  sets: [],
  tokens: undefined,
};

const item = JSON.stringify(
  buildRegistryItem(
    {
      folder: "button",
      title: "Button",
      license: "MIT",
      access: "free",
      contract: { ...buttonContract, version: "0.1.0" },
      design: buttonDesign,
    },
    {
      files: {
        "button.contract.ts": "export const contract = 1;\n",
        "button.design.ts": "export const design = 1;\n",
      },
      engineRange: "^0.1.0",
    },
  ),
);

function own(seen: Seen): Answer {
  const path = seen.url.split("?")[0];
  if (path === "/r/button.json") return { body: item };
  if (path === "/api/r/button.json") {
    return seen.headers.authorization === "Bearer token-1"
      ? { body: item }
      : { status: 401, body: { error: "Sign in." } };
  }
  if (path === "/api/r/auth.json") {
    return {
      body: {
        device_authorization_endpoint: `${base}device/code`,
        token_endpoint: `${base}device/token`,
        revocation_endpoint: `${base}device/revoke`,
        client_id: "a-cli",
      },
    };
  }
  if (path === "/api/r/device/code") {
    return {
      body: {
        device_code: "device-1",
        user_code: "ABCD-EFGH",
        verification_uri: `${origin}/account/device`,
        verification_uri_complete: `${origin}/account/device?user_code=ABCD-EFGH`,
        expires_in: 900,
        interval: 5,
      },
    };
  }
  if (path === "/api/r/device/token") {
    return { body: { access_token: "token-1", token_type: "Bearer", expires_in: 60 } };
  }
  if (path === "/api/r/device/revoke") return { body: {} };
  return { status: 404, body: {} };
}

const paths = () => seen.map(({ method, url }) => `${method} ${url}`);
const sent = (path: string) => seen.filter(({ url }) => url === path);

/** Logs in without waiting, and returns the seconds it would have waited and the pages it opened. */
async function signIn(registry = base) {
  const waits: number[] = [];
  const opened: string[] = [];
  await login(registry, {
    log: (line) => log.push(line),
    open: (url) => opened.push(url),
    wait: async (seconds) => waits.push(seconds),
  });
  return { waits, opened };
}
const signOut = (registry = base) => logout(registry, { log: (line) => log.push(line) });

beforeEach(async () => {
  root = mkdtempSync(join(tmpdir(), "engine-login-"));
  vi.stubEnv("XDG_CONFIG_HOME", join(root, "home"));
  vi.stubEnv("APPDATA", join(root, "home"));
  vi.stubEnv("UIUXENGINE_TOKEN", undefined);
  mkdirSync(join(root, "node_modules/@uiuxengine/core"), { recursive: true });
  writeFileSync(
    join(root, "node_modules/@uiuxengine/core/package.json"),
    JSON.stringify({ version: "0.1.2" }),
  );
  seen = [];
  answers = {};
  log = [];
  server = createServer(async (message, response) => {
    let body = "";
    for await (const chunk of message) body += chunk;
    const one: Seen = {
      method: message.method ?? "",
      url: message.url ?? "",
      headers: message.headers,
      form: Object.fromEntries(new URLSearchParams(body)),
    };
    seen.push(one);
    const set = answers[one.url];
    const answer = (Array.isArray(set) ? set.shift() : set) ?? own(one);
    response.writeHead(answer.status ?? 200, answer.headers);
    response.end(typeof answer.body === "string" ? answer.body : JSON.stringify(answer.body ?? {}));
  });
  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
  origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  base = `${origin}/api/r/`;
});

afterEach(async () => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  server.closeAllConnections();
  await new Promise((done) => server.close(done));
  rmSync(root, { recursive: true, force: true });
});

describe("a registry's base", () => {
  it("is normalized", () => {
    for (const registry of [
      "https://example.com/api/r",
      "HTTPS://Example.COM:443/api/r/",
      "https://example.com/api/r?x=1#y",
      "https://example.com/api/other/../r",
    ]) {
      expect(registryBase(registry)).toBe("https://example.com/api/r/");
    }
  });

  it("refuses what isn't a registry's URL", () => {
    expect(() => registryBase("../registry")).toThrow("isn't a registry's URL");
    expect(() => registryBase("http://registry.example.com/r")).toThrow("isn't HTTPS");
    expect(() => registryBase("https://ada:hunter2@example.com/r")).toThrow(
      "A registry's URL can't have a user name or password in it.",
    );
  });

  it("contains only the URLs below it", () => {
    const scope = "https://example.com/api/r/";
    expect(isInBase(scope, "https://example.com/api/r/button.json")).toBe(true);
    for (const outside of [
      "https://example.com/r/button.json",
      "https://example.com/api/rx/button.json",
      "https://example.com/api/r/../button.json",
      "https://example.com/api/r/%2e%2e/button.json",
      "http://example.com/api/r/button.json",
      "https://example.com:8443/api/r/button.json",
      "https://example.com.evil.example/api/r/button.json",
      "https://ada@example.com/api/r/button.json",
      "button.json",
    ]) {
      expect(isInBase(scope, outside), outside).toBe(false);
    }
  });
});

describe("requests", () => {
  const elsewhere = { status: 302, headers: { location: "/r/button.json" } };

  it("follows a redirect to another host without a credential, checking every hop", async () => {
    const other = origin.replace("127.0.0.1", "localhost");
    answers["/r/moved.json"] = { status: 302, headers: { location: `${other}/r/button.json` } };
    expect((await request(`${origin}/r/moved.json`)).status).toBe(200);
    answers["/r/moved.json"] = {
      status: 302,
      headers: { location: "http://registry.example.com/button.json" },
    };
    await expect(request(`${origin}/r/moved.json`)).rejects.toThrow("isn't HTTPS");
  });

  it("follows a credentialed redirect only inside the base, up to 3 times", async () => {
    const options = { base, token: "token-1" };
    answers["/api/r/old.json"] = { status: 302, headers: { location: "button.json" } };
    expect((await request(`${base}old.json`, options)).status).toBe(200);
    answers["/api/r/loop.json"] = { status: 302, headers: { location: "loop.json" } };
    await expect(request(`${base}loop.json`, options)).rejects.toThrow("too many times");
    expect(sent("/api/r/loop.json")).toHaveLength(4);

    answers["/api/r/out.json"] = elsewhere;
    await expect(request(`${base}out.json`, options)).rejects.toThrow("outside the registry");
    expect(sent("/r/button.json")).toEqual([]);
  });

  it("keeps discovery inside the base, and follows no redirect with a form", async () => {
    answers["/api/r/auth.json"] = elsewhere;
    await expect(signIn()).rejects.toThrow("outside the registry");
    delete answers["/api/r/auth.json"];
    for (const path of ["code", "token", "revoke"]) {
      const location = `${base}device/${path}`;
      answers[`/api/r/device/${path}`] = { status: 307, headers: { location: "again" } };
      await expect(request(location, { base, form: { token: "x" } })).rejects.toThrow(
        "doesn't follow",
      );
    }
    expect(paths().filter((path) => /again|\/r\/button/.test(path))).toEqual([]);
  });

  it("sends nothing over plain HTTP to another machine", async () => {
    const fetched = vi.fn();
    vi.stubGlobal("fetch", fetched);
    const remote = "http://registry.example.com/api/r/";
    await expect(login(remote)).rejects.toThrow("isn't HTTPS");
    await expect(logout(remote)).rejects.toThrow("isn't HTTPS");
    for (const path of ["auth.json", "button.json"]) {
      await expect(request(`${remote}${path}`, { base: remote, token: "x" })).rejects.toThrow(
        "isn't HTTPS",
      );
    }
    for (const path of ["code", "token", "revoke"]) {
      await expect(request(`${remote}device/${path}`, { base: remote, form: {} })).rejects.toThrow(
        "isn't HTTPS",
      );
    }
    expect(fetched).not.toHaveBeenCalled();
  });
});

describe("login", () => {
  it("signs in with a device authorization and saves the token for its base", async () => {
    answers["/api/r/device/token"] = [
      { status: 400, body: { error: "authorization_pending" } },
      { status: 400, body: { error: "slow_down" } },
      { status: 503, body: "down" },
    ];
    const { waits, opened } = await signIn(`${origin}/api/r`);
    expect(waits).toEqual([5, 5, 10, 15]);
    expect(opened).toEqual([`${origin}/account/device?user_code=ABCD-EFGH`]);
    expect(log.join("\n")).toContain("ABCD-EFGH");
    expect(log.join("\n")).toContain(`${origin}/account/device`);
    expect(log.join("\n")).not.toContain("token-1");
    expect(readCredentials()).toEqual({ [base]: "token-1" });
    expect(sent("/api/r/device/token")[0]?.form).toMatchObject({
      grant_type: "urn:ietf:params:oauth:grant-type:device_code",
      device_code: "device-1",
      client_id: "a-cli",
    });
  });

  it("stops when the code is denied, expires or is never approved", async () => {
    answers["/api/r/device/token"] = { status: 400, body: { error: "access_denied" } };
    await expect(signIn()).rejects.toThrow("The sign-in was denied.");
    answers["/api/r/device/token"] = { status: 400, body: { error: "expired_token" } };
    await expect(signIn()).rejects.toThrow("The code expired");
    seen = [];
    answers["/api/r/device/token"] = { status: 400, body: { error: "authorization_pending" } };
    await expect(signIn()).rejects.toThrow("The code expired");
    expect(sent("/api/r/device/token")).toHaveLength(900 / 5);
    expect(existsSync(credentialsFile())).toBe(false);
  });

  it("says when a registry doesn't offer sign-in", async () => {
    await expect(signIn(`${origin}/r`)).rejects.toThrow("This registry doesn't offer sign-in.");
  });

  it("refuses endpoints outside the base, and sends them nothing", async () => {
    for (const field of [
      "device_authorization_endpoint",
      "token_endpoint",
      "revocation_endpoint",
    ]) {
      for (const endpoint of [`${origin}/r/code`, "https://evil.example/api/r/code", undefined]) {
        const discovery = own({ url: "/api/r/auth.json" } as Seen).body as object;
        answers["/api/r/auth.json"] = { body: { ...discovery, [field]: endpoint } };
        await expect(signIn()).rejects.toThrow(`names a ${field} that isn't inside the registry`);
      }
    }
    expect(seen.every(({ method }) => method === "GET")).toBe(true);
  });

  it("neither opens nor prints a sign-in page that isn't the registry's", async () => {
    const code = own({ url: "/api/r/device/code" } as Seen).body as object;
    for (const page of [
      "https://evil.example/account/device",
      `${origin.replace("127.0.0.1", "ada@127.0.0.1")}/account/device`,
      "javascript:alert(1)",
      "file:///etc/passwd",
      "-a",
    ]) {
      for (const field of ["verification_uri", "verification_uri_complete"]) {
        const open = vi.fn();
        answers["/api/r/device/code"] = { body: { ...code, [field]: page } };
        await expect(login(base, { open, log: (line) => log.push(line) })).rejects.toThrow(
          "isn't on the registry's own site",
        );
        expect(open).not.toHaveBeenCalled();
      }
    }
    expect(log).toEqual([]);
  });

  it("prints a registry's text without control characters", async () => {
    answers["/api/r/device/code"] = {
      status: 400,
      body: { error: "invalid_client", error_description: "No\u001b[2J\nsuch client" },
    };
    await expect(signIn()).rejects.toThrow("The sign-in failed: No [2J such client.");
  });

  it("replaces the token of an earlier login, and revokes it", async () => {
    saveCredential(base, "token-0");
    saveCredential("https://example.com/r/", "other");
    await signIn();
    expect(readCredentials()).toEqual({ [base]: "token-1", "https://example.com/r/": "other" });
    expect(sent("/api/r/device/revoke").map(({ form }) => form.token)).toEqual(["token-0"]);

    answers["/api/r/device/revoke"] = { status: 500 };
    await signIn(); // the revocation is best effort
  });

  it("warns that UIUXENGINE_TOKEN is used instead, for the default registry only", async () => {
    vi.stubEnv("UIUXENGINE_TOKEN", "ci-key");
    await signIn();
    expect(log.join("\n")).not.toContain("UIUXENGINE_TOKEN");
    vi.stubGlobal("fetch", async (url: string) => {
      const answer = own({ url: new URL(url).pathname, headers: {} } as Seen).body;
      return new Response(
        JSON.stringify(answer).replaceAll(origin, new URL(LOGIN_REGISTRY).origin),
      );
    });
    await signIn(LOGIN_REGISTRY);
    expect(log.at(-1)).toContain("UIUXENGINE_TOKEN is set");
    expect(log.join("\n")).not.toContain("ci-key");
  });

  it("opens the browser without a shell, and only for a person at a terminal", () => {
    const url = "https://example.com/account/device?user_code=A&x=$(id)";
    expect(browserCommand(url, "darwin")).toEqual(["open", [url]]);
    expect(browserCommand(url, "linux")).toEqual(["xdg-open", [url]]);
    expect(browserCommand(url, "win32")).toEqual([
      "rundll32",
      ["url.dll,FileProtocolHandler", url],
    ]);
    expect(opensBrowser(undefined, true, {})).toBe(true);
    expect(opensBrowser(true, true, {})).toBe(false);
    expect(opensBrowser(undefined, false, {})).toBe(false);
    expect(opensBrowser(undefined, true, { CI: "true" })).toBe(false);
  });
});

describe("the credentials file", () => {
  it("is in the user's configuration folder", () => {
    expect(credentialsFile({ XDG_CONFIG_HOME: "/config" }, "linux")).toBe(
      "/config/uiuxengine/credentials.json",
    );
    expect(credentialsFile({ XDG_CONFIG_HOME: "relative" }, "linux")).toMatch(
      /\/\.config\/uiuxengine\/credentials\.json$/,
    );
    expect(credentialsFile({ APPDATA: "/roaming", XDG_CONFIG_HOME: "/config" }, "win32")).toBe(
      "/roaming/uiuxengine/credentials.json",
    );
  });

  it.skipIf(process.platform === "win32")("can be read only by its owner", () => {
    const file = credentialsFile();
    mkdirSync(dirname(file), { recursive: true });
    chmodSync(dirname(file), 0o755);
    saveCredential(base, "token-0");
    chmodSync(file, 0o644);
    saveCredential(base, "token-1");
    expect(statSync(file).mode & 0o777).toBe(0o600);
    expect(statSync(dirname(file)).mode & 0o777).toBe(0o700);
  });

  it("is replaced whole, and survives a write that fails", () => {
    saveCredential(base, "token-0");
    const file = credentialsFile();
    expect(readdirSync(dirname(file))).toEqual(["credentials.json"]);
    const before = readFileSync(file, "utf8");
    expect(JSON.parse(before)).toEqual({
      credentialsVersion: 1,
      registries: { [base]: { token: "token-0" } },
    });
    // A folder in the file's place makes the rename fail.
    rmSync(file);
    mkdirSync(join(file, "in-the-way"), { recursive: true });
    expect(() => saveCredential(base, "token-1")).toThrow();
    expect(readdirSync(dirname(file))).toEqual(["credentials.json"]);
  });

  it("is refused when the CLI can't read it, without showing what's in it", async () => {
    mkdirSync(dirname(credentialsFile()), { recursive: true });
    for (const content of [
      '{"secret-token',
      '{"credentialsVersion":2,"registries":{"secret-token":1}}',
      '{"credentialsVersion":1,"registries":{"https://example.com":{"token":"secret-token"}}}',
    ]) {
      writeFileSync(credentialsFile(), content);
      const error = await signIn().catch((error: Error) => error.message);
      expect(error).toContain("Delete it and log in again.");
      expect(error).not.toContain("secret-token");
    }
    expect(seen).toEqual([]);
  });
});

describe("logout", () => {
  it("revokes the token and deletes it", async () => {
    saveCredential(base, "token-1");
    await signOut();
    expect(sent("/api/r/device/revoke")[0]?.form.token).toBe("token-1");
    expect(readCredentials()).toEqual({});
    expect(log).toEqual([`Signed out of ${base}`]);
    log = [];
    await signOut();
    expect(log).toEqual([`You aren't signed in to ${base}`]);
  });

  it("deletes the token when the registry refuses or can't be reached, and says so", async () => {
    for (const fail of [
      () => {
        answers["/api/r/device/revoke"] = { status: 500 };
      },
      () => {
        answers["/api/r/auth.json"] = { status: 404 };
      },
      () => vi.stubGlobal("fetch", () => Promise.reject(new TypeError("fetch failed"))),
    ]) {
      saveCredential(base, "token-1");
      log = [];
      fail();
      await signOut();
      expect(readCredentials()).toEqual({});
      expect(log.join("\n")).toContain("not revoked");
      expect(log.join("\n")).not.toContain("token-1");
    }
  });

  it("says that UIUXENGINE_TOKEN stays", async () => {
    vi.stubEnv("UIUXENGINE_TOKEN", "ci-key");
    await signOut(LOGIN_REGISTRY);
    expect(log.at(-1)).toContain("UIUXENGINE_TOKEN is still set");
  });
});

describe("which credential is used", () => {
  it("is the saved one with the longest base, and none outside it", () => {
    saveCredential("https://example.com/", "site");
    saveCredential("https://example.com/api/r/", "registry");
    expect(findCredential("https://example.com/api/r/button.json")?.token).toBe("registry");
    expect(findCredential("https://example.com/r/button.json")?.token).toBe("site");
    expect(findCredential("https://example.org/r/button.json")).toBeUndefined();
    expect(findCredential("/registry/button.json")).toBeUndefined();
  });

  it("is UIUXENGINE_TOKEN before the file, for uiuxengine.com's own registry only", () => {
    saveCredential(LOGIN_REGISTRY, "saved");
    saveCredential(base, "token-1");
    expect(findCredential(`${LOGIN_REGISTRY}button.json`)?.token).toBe("saved");
    vi.stubEnv("UIUXENGINE_TOKEN", "ci-key");
    expect(findCredential(`${LOGIN_REGISTRY}button.json`)?.token).toBe("ci-key");
    expect(findCredential("https://uiuxengine.com/r/button.json")).toBeUndefined();
    expect(findCredential(`${base}button.json`)?.token).toBe("token-1");
  });
});

describe("add and upgrade", () => {
  it("send the credential to its registry, and never to the public one beside it", async () => {
    await signIn();
    await add(root, config, "button", { registry: `${origin}/r` });
    expect(sent("/r/button.json")[0]?.headers.authorization).toBeUndefined();

    await upgrade(root, config, "button", { registry: `${origin}/api/r` });
    expect(sent("/api/r/button.json")[0]?.headers.authorization).toBe("Bearer token-1");
    const lock = readFileSync(join(root, "uiuxengine.lock.json"), "utf8");
    expect(readLockfile(root).items["uiux.button"]?.source).toBe(`${base}button.json`);
    expect(lock).not.toContain("token-1");

    await upgrade(root, config, "button"); // from the source the lockfile records
    expect(sent("/api/r/button.json")[1]?.headers.authorization).toBe("Bearer token-1");
  });

  it("name the login command for a missing, expired or revoked credential", async () => {
    const expected = `needs you to sign in. Run npx @uiuxengine/cli login ${base}.`;
    await expect(add(root, config, `${base}button.json`)).rejects.toThrow(expected);
    answers["/api/r/button/1.0.0.json"] = { status: 401 };
    await expect(add(root, config, `${base}button/1.0.0.json`)).rejects.toThrow(expected);
    saveCredential(base, "revoked");
    await expect(add(root, config, `${base}button.json`)).rejects.toThrow(expected);

    vi.stubGlobal("fetch", async () => new Response("{}", { status: 401 }));
    await expect(add(root, config, `${LOGIN_REGISTRY}button/1.0.0.json`)).rejects.toThrow(
      "Run npx @uiuxengine/cli login.",
    );
    await expect(add(root, config, "https://example.com/$(id)/button.json")).rejects.toThrow(
      "Run npx @uiuxengine/cli login <registry>.",
    );
    vi.stubEnv("UIUXENGINE_TOKEN", "ci-key");
    await expect(add(root, config, `${LOGIN_REGISTRY}button.json`)).rejects.toThrow(
      "refused the token in UIUXENGINE_TOKEN",
    );
  });

  it("say when the registry has withdrawn the version, and install it", async () => {
    await signIn();
    const { text } = await request(`${base}button.json`, { base, token: "token-1" });
    answers["/api/r/button/0.1.0.json"] = {
      body: JSON.parse(text),
      headers: { "x-uiux-withdrawn": "2026-12-30T10:00:00.000Z" },
    };
    const report = await add(root, config, `${base}button/0.1.0.json`);
    expect(report.withdrawn).toBe("2026-12-30T10:00:00.000Z");
    expect(report.files.every(({ status }) => status === "added")).toBe(true);
    expect((await upgrade(root, config, "button")).withdrawn).toBe("2026-12-30T10:00:00.000Z");
    const latest = await upgrade(root, config, "button", { registry: base });
    expect(latest.withdrawn).toBeUndefined();
  });

  it("show why the registry refused an item", async () => {
    answers["/api/r/button.json"] = { status: 403, body: { error: "This item needs\u0007 more." } };
    await expect(add(root, config, `${base}button.json`)).rejects.toThrow(
      "button.json was refused: This item needs more.",
    );
    answers["/api/r/button.json"] = { status: 403, body: "<html>" };
    await expect(add(root, config, `${base}button.json`)).rejects.toThrow("answered 403");
  });

  it("refuse a URL that carries a credential before requesting or writing anything", async () => {
    const urls = [
      `${origin}/r/button.json?token=hunter2`,
      `${origin}/r/button.json?access_token=hunter2`,
      `${origin}/r/button.json?X-Amz-Signature=hunter2`,
      `${origin}/r/button.json?apiKey=hunter2`,
      `${origin.replace("//", "//ada:hunter2@")}/r/button.json`,
    ];
    for (const url of urls) {
      const error = await add(root, config, url).catch((error: Error) => error.message);
      expect(error, url).toContain("uiuxengine.lock.json would record");
      expect(error).not.toContain("hunter2");
    }
    expect(seen).toEqual([]);
    expect(existsSync(join(root, "src"))).toBe(false);

    await add(root, config, `${origin}/r/button.json?keyword=a&ref=main`);
    const lock = JSON.parse(readFileSync(join(root, "uiuxengine.lock.json"), "utf8"));
    lock.items["uiux.button"].source = urls[0];
    writeFileSync(join(root, "uiuxengine.lock.json"), JSON.stringify(lock));
    seen = [];
    await expect(upgrade(root, config, "button")).rejects.toThrow("would record");
    expect(seen).toEqual([]);
  });
});

describe("the command", () => {
  const bin = join(dirname(fileURLToPath(import.meta.url)), "bin.ts");
  const run = (...args: string[]) =>
    promisify(execFile)(process.execPath, ["--conditions=@uiuxengine/source", bin, ...args], {
      cwd: root,
      env: { ...process.env, NO_COLOR: "1" },
    });

  it("logs in and out in a project whose config fails to load", async () => {
    writeFileSync(join(root, "uiuxengine.config.ts"), "throw new Error('broken config');\n");
    answers["/api/r/device/code"] = {
      body: { ...(own({ url: "/api/r/device/code" } as Seen).body as object), interval: 0.01 },
    };
    const { stdout } = await run("login", `${origin}/api/r`, "--no-browser");
    expect(stdout).toContain("ABCD-EFGH");
    expect(stdout).toContain(`Signed in to ${base}`);
    expect(readCredentials()).toEqual({ [base]: "token-1" });
    expect((await run("logout", "--registry", `${origin}/api/r`)).stdout).toContain("Signed out");
    expect(readCredentials()).toEqual({});
    await expect(run("generate")).rejects.toThrow("broken config");
  });
});
