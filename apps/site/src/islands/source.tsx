import { Button, Field, LinkButton, Option, Select, Toolbar } from "@uiuxengine/react";
import { type ReactNode, useEffect, useState } from "react";
import { CopyButton } from "./copy.tsx";

/**
 * Where a block's files are. A free block's are in its registry item, which anyone can read. A Pro
 * block's come from the account service, for members (ADR 0059).
 */
export type SourceLocation =
  | { from: "registry"; item: string }
  | {
      from: "members";
      name: string;
      proPage: string;
      /** Whether the site links to accounts. Without them nobody can be signed in. */
      accounts: boolean;
    };

interface Source {
  version: string;
  /** Every version this person may read, newest first. */
  versions: string[];
  files: { path: string; content: string }[];
}

type Answer =
  | { status: "asking" | "signed-out" | "failed" }
  | { status: "refused"; message: string; version: string | null; member: boolean }
  | { status: "shown"; source: Source };

const TIMEOUT_MS = 10_000;

function readSource(value: unknown): Source | undefined {
  const { version, versions = [], files } = (value ?? {}) as Partial<Source>;
  const valid =
    typeof version === "string" &&
    Array.isArray(versions) &&
    Array.isArray(files) &&
    files.length > 0 &&
    files.every((file) => typeof file?.path === "string" && typeof file.content === "string");
  // A registry item is one version of its block.
  return valid
    ? { version, versions: versions.length > 0 ? versions : [version], files }
    : undefined;
}

/** Asks for the source this person may read, on the site's own origin. */
async function askFor(location: SourceLocation, version: string | null): Promise<Answer> {
  const members = location.from === "members";
  const url = members
    ? `/api/source/${location.name}${version ? `/${version}` : ""}.json`
    : location.item;
  try {
    const response = await fetch(url, {
      cache: members ? "no-store" : "default",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    const body: unknown = await response.json();
    if (response.ok) {
      const source = readSource(body);
      return source ? { status: "shown", source } : { status: "failed" };
    }
    if (!members) return { status: "failed" };
    if (response.status === 401) return { status: "signed-out" };
    const { error, reason, downloadable } = (body ?? {}) as Record<string, unknown>;
    if (response.status !== 403 || typeof error !== "string" || typeof reason !== "string") {
      return { status: "failed" };
    }
    return {
      status: "refused",
      message: error,
      version: typeof downloadable === "string" ? downloadable : null,
      member: reason !== "no-membership",
    };
  } catch {
    return { status: "failed" };
  }
}

/** A block's files. Nothing is asked for until `open`, when a person can see the answer. */
export function SourceView({ location, open }: { location: SourceLocation; open: boolean }) {
  const canAsk = location.from === "registry" || location.accounts;
  const [version, setVersion] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [answer, setAnswer] = useState<Answer>({ status: canAsk ? "asking" : "signed-out" });

  // biome-ignore lint/correctness/useExhaustiveDependencies: `attempt` asks again
  useEffect(() => {
    if (!open || !canAsk) return;
    let left = false;
    void askFor(location, version).then((next) => {
      if (!left) setAnswer(next);
    });
    return () => {
      left = true;
    };
  }, [open, canAsk, location, version, attempt]);

  if (answer.status === "shown") return <Files source={answer.source} onVersion={setVersion} />;
  if (answer.status === "asking") {
    return (
      <Message>
        <p role="status">Loading the code…</p>
      </Message>
    );
  }
  if (answer.status === "failed" || location.from === "registry") {
    return (
      <Message>
        <p role="status">The code couldn't be loaded.</p>
        <Button label="Try again" onPress={() => setAttempt((value) => value + 1)} />
      </Message>
    );
  }
  const getPro = (
    <LinkButton variant="primary" href={`${location.proPage}#price`} label="Get Pro" />
  );
  if (answer.status === "refused" && answer.member) {
    const kept = answer.version;
    return (
      <Message>
        <p role="status">{answer.message}</p>
        {kept ? <Button label={`Show version ${kept}`} onPress={() => setVersion(kept)} /> : getPro}
      </Message>
    );
  }
  return (
    <Message>
      <p role="status">
        {answer.status === "signed-out"
          ? "Members read and copy this block's code here."
          : "Your account has no Pro membership. Members read and copy this block's code here."}
      </p>
      {getPro}
      {answer.status === "signed-out" && location.accounts ? (
        <LinkButton href={`/account/?next=/blocks/${location.name}/`} label="Sign in" />
      ) : null}
    </Message>
  );
}

/** What stands where the code would be. */
function Message({ children }: { children: ReactNode }) {
  return <div className="source-message">{children}</div>;
}

const languageOf = (path: string) => (path.endsWith(".md") ? "" : (path.split(".").pop() ?? ""));

function Files({ source, onVersion }: { source: Source; onVersion: (version: string) => void }) {
  const [chosen, setChosen] = useState<string | null>(null);
  const [html, setHtml] = useState<{ content: string; html: string }>();
  const file = source.files.find(({ path }) => path === chosen) ?? source.files[0];
  const content = file?.content ?? "";
  const language = languageOf(file?.path ?? "");

  // The highlighter is only for this tab, so only a browser that shows it loads it.
  useEffect(() => {
    let left = false;
    import("../highlight.ts")
      .then(({ highlight }) => {
        if (!left) setHtml({ content, html: highlight(content, language) });
      })
      .catch(() => {});
    return () => {
      left = true;
    };
  }, [content, language]);

  return (
    <>
      <Toolbar className="source-bar" accessibleLabel="Source">
        <Field label="File">
          <Select value={file?.path ?? null} onValueChange={({ value }) => setChosen(value)}>
            {source.files.map(({ path }) => (
              <Option key={path} value={path} label={path} />
            ))}
          </Select>
        </Field>
        <Field label="Version">
          <Select value={source.version} onValueChange={({ value }) => value && onVersion(value)}>
            {source.versions.map((version) => (
              <Option key={version} value={version} label={version} />
            ))}
          </Select>
        </Field>
      </Toolbar>
      <div className="code workbench-code">
        {/* biome-ignore lint/a11y/noNoninteractiveTabindex: keyboard users scroll long code */}
        <pre tabIndex={0}>
          {html?.content === content ? (
            // biome-ignore lint/security/noDangerouslySetInnerHtml: highlight.js output of escaped code.
            <code className="hljs" dangerouslySetInnerHTML={{ __html: html.html }} />
          ) : (
            <code className="hljs">{content}</code>
          )}
        </pre>
        <CopyButton />
      </div>
    </>
  );
}
