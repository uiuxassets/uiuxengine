import {
  Button,
  Field,
  LinkButton,
  Option,
  Segment,
  SegmentedControl,
  Select,
  Splitter,
  Tab,
  TabList,
  TabPanel,
  Tabs,
  Toolbar,
} from "@uiuxengine/react";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { CopyButton } from "./copy.tsx";
import { usePageModes } from "./token-store.ts";

export interface ProItemProps {
  name: string;
  title: string;
  /** The images' addresses from this page, and their size in pixels. */
  images: { light: string; dark: string; width: number; height: number };
  /** The live preview's address, on an origin of its own (ADR 0059). */
  preview: string;
  proPage: string;
  /** Whether the site links to accounts. Without them nobody can be signed in. */
  accounts: boolean;
}

/** An item's light and dark image, of which the page's color mode shows one. */
export function ProImages({ title, images }: Pick<ProItemProps, "title" | "images">) {
  return (["light", "dark"] as const).map((mode) => (
    <img
      key={mode}
      className={`pro-image pro-image-${mode}`}
      src={images[mode]}
      width={images.width}
      height={images.height}
      alt={`${title} in an example application`}
      loading="lazy"
    />
  ));
}

/**
 * A Pro item's live preview, and its code for members. Without script, and until the preview can
 * load, the page shows the item's image.
 */
export function ProItem(props: ProItemProps) {
  const [tab, setTab] = useState("preview");
  return (
    <Tabs value={tab} onValueChange={({ value }) => value && setTab(value)}>
      <TabList className="needs-script" accessibleLabel={props.title}>
        <Tab value="preview" label="Preview" />
        <Tab value="code" label="Code" />
      </TabList>
      <TabPanel value="preview" className="pro-panel" tabIndex={-1}>
        <Preview {...props} />
      </TabPanel>
      <TabPanel value="code" className="pro-panel" tabIndex={-1}>
        <Code {...props} open={tab === "code"} />
      </TabPanel>
    </Tabs>
  );
}

const WIDTHS = { desktop: null, tablet: 768, phone: 375 } as const;
type Device = keyof typeof WIDTHS;
const MIN_WIDTH = 320;
const MIN_HEIGHT = 200;
const MAX_HEIGHT = 1000;
const START_HEIGHT = 420;

/** The width of the area the frame can take, measured again whenever it changes. */
function useWidth() {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    if (!ref.current) return;
    const observer = new ResizeObserver(([entry]) => {
      // The hidden panel of a tab has no width, and the last one still counts.
      if (entry && entry.contentRect.width > 0) setWidth(Math.floor(entry.contentRect.width));
    });
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);
  return [ref, width] as const;
}

function Preview({ title, images, preview }: ProItemProps) {
  const id = useId();
  const page = usePageModes();
  const [area, available] = useWidth();
  const frame = useRef<HTMLIFrameElement>(null);
  const screen = useRef<HTMLDivElement>(null);
  const [mode, setMode] = useState<string | null>(null);
  /** The frame's width, or `null` for all there is. */
  const [wanted, setWanted] = useState<number | null>(null);
  const [height, setHeight] = useState(START_HEIGHT);
  const [source, setSource] = useState<string>();
  const [fullScreen, setFullScreen] = useState(false);

  const shownMode = mode ?? page["color-mode"] ?? "light";
  const address = `${preview}#mode=${shownMode}&density=${page.density ?? "standard"}`;
  // The first address is the frame's own. Later ones only change its fragment, so it keeps its state.
  const current = useRef(address);
  const follow = useCallback(() => {
    frame.current?.contentWindow?.location.replace(current.current);
  }, []);
  useEffect(() => {
    current.current = address;
    if (source) follow();
  }, [address, source, follow]);
  useEffect(() => {
    setSource(current.current);
    setFullScreen(document.fullscreenEnabled === true);
  }, []);

  const width = Math.min(wanted ?? available, available);
  const device = (Object.keys(WIDTHS) as Device[]).find((name) => WIDTHS[name] === wanted) ?? null;

  return (
    <>
      <div className="pro-bar needs-script">
        <SegmentedControl
          className="pro-widths"
          accessibleLabel="Width"
          value={device}
          onValueChange={({ value }) => value && setWanted(WIDTHS[value as Device])}
        >
          <Segment value="desktop" label="Desktop" />
          <Segment value="tablet" label="Tablet" />
          <Segment value="phone" label="Phone" />
        </SegmentedControl>
        <SegmentedControl
          accessibleLabel="Color mode"
          value={shownMode}
          onValueChange={({ value }) => value && setMode(value)}
        >
          <Segment value="light" label="Light" />
          <Segment value="dark" label="Dark" />
        </SegmentedControl>
        {fullScreen ? (
          <Button
            variant="ghost"
            label="Full screen"
            onPress={() =>
              void screen.current?.requestFullscreen().catch(() => setFullScreen(false))
            }
          />
        ) : null}
      </div>
      <div className="pro-stage" ref={area}>
        {source && available ? (
          <>
            <div className="pro-frame" ref={screen} style={{ width, height }}>
              <iframe
                ref={frame}
                id={`${id}frame`}
                src={source}
                title={`${title}, live preview`}
                sandbox="allow-scripts allow-same-origin"
                referrerPolicy="no-referrer"
                onLoad={follow}
              />
            </div>
            <Splitter
              className="pro-resize-width"
              accessibleLabel="Resize the preview's width"
              aria-controls={`${id}frame`}
              orientation="vertical"
              min={Math.min(MIN_WIDTH, available)}
              max={available}
              step={8}
              value={width}
              valueText={`${width} pixels`}
              onValueChange={({ value }) =>
                setWanted(value >= available ? null : Math.round(value))
              }
            />
            <Splitter
              className="pro-resize-height"
              accessibleLabel="Resize the preview's height"
              aria-controls={`${id}frame`}
              orientation="horizontal"
              min={MIN_HEIGHT}
              max={MAX_HEIGHT}
              step={8}
              value={height}
              valueText={`${height} pixels`}
              onValueChange={({ value }) => setHeight(Math.round(value))}
            />
          </>
        ) : (
          <ProImages title={title} images={images} />
        )}
      </div>
    </>
  );
}

interface Source {
  version: string;
  /** Every version this member may have, newest first. */
  versions: string[];
  files: { path: string; content: string }[];
}

type Answer =
  | { status: "asking" | "signed-out" | "failed" }
  | { status: "refused"; message: string; version: string | null; member: boolean }
  | { status: "shown"; source: Source };

const TIMEOUT_MS = 10_000;

const isSource = (value: unknown): value is Source => {
  const { version, versions, files } = (value ?? {}) as Partial<Source>;
  return (
    typeof version === "string" &&
    Array.isArray(versions) &&
    Array.isArray(files) &&
    files.length > 0 &&
    files.every((file) => typeof file?.path === "string" && typeof file.content === "string")
  );
};

/** Asks the account service, on the site's own origin, for the source this person may read. */
async function askFor(name: string, version: string | null): Promise<Answer> {
  try {
    const response = await fetch(`/api/source/${name}${version ? `/${version}` : ""}.json`, {
      cache: "no-store",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    const body: unknown = await response.json();
    if (response.ok)
      return isSource(body) ? { status: "shown", source: body } : { status: "failed" };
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

function Code({
  name,
  proPage,
  accounts,
  open,
}: ProItemProps & {
  open: boolean;
}) {
  const [version, setVersion] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [answer, setAnswer] = useState<Answer>({ status: accounts ? "asking" : "signed-out" });

  // biome-ignore lint/correctness/useExhaustiveDependencies: `attempt` asks again
  useEffect(() => {
    if (!open || !accounts) return;
    let left = false;
    void askFor(name, version).then((next) => {
      if (!left) setAnswer(next);
    });
    return () => {
      left = true;
    };
  }, [open, accounts, name, version, attempt]);

  if (answer.status === "shown") {
    return <Files source={answer.source} onVersion={setVersion} />;
  }
  if (answer.status === "asking") {
    return (
      <Locked>
        <p role="status">Loading the code…</p>
      </Locked>
    );
  }
  if (answer.status === "failed") {
    return (
      <Locked>
        <p role="status">The code couldn't be loaded.</p>
        <Button label="Try again" onPress={() => setAttempt((value) => value + 1)} />
      </Locked>
    );
  }
  if (answer.status === "refused" && answer.member) {
    const kept = answer.version;
    return (
      <Locked>
        <p role="status">{answer.message}</p>
        {kept ? (
          <Button label={`Show version ${kept}`} onPress={() => setVersion(kept)} />
        ) : (
          <LinkButton variant="primary" href={`${proPage}#price`} label="Get Pro" />
        )}
      </Locked>
    );
  }
  return (
    <Locked>
      <p role="status">
        {answer.status === "signed-out"
          ? "Members read and copy this block's code here."
          : "Your account has no Pro membership. Members read and copy this block's code here."}
      </p>
      <LinkButton variant="primary" href={`${proPage}#price`} label="Get Pro" />
      {answer.status === "signed-out" && accounts ? (
        <LinkButton href={`/account/?next=/blocks/${name}/`} label="Sign in" />
      ) : null}
    </Locked>
  );
}

const LINES = [38, 62, 54, 0, 46, 71, 58, 33, 49];

/** What stands where the code would be. Its lines are drawn, and hold nothing of the block. */
function Locked({ children }: { children: React.ReactNode }) {
  return (
    <div className="pro-locked">
      <div className="pro-lines" aria-hidden="true">
        {LINES.map((width) => (
          <span key={width} style={{ width: `${width}%` }} />
        ))}
      </div>
      <div className="pro-locked-message">{children}</div>
    </div>
  );
}

const languageOf = (path: string) => (path.endsWith(".md") ? "" : (path.split(".").pop() ?? ""));

function Files({ source, onVersion }: { source: Source; onVersion: (version: string) => void }) {
  const [chosen, setChosen] = useState<string | null>(null);
  const [html, setHtml] = useState<{ content: string; html: string }>();
  const file = source.files.find(({ path }) => path === chosen) ?? source.files[0];
  const content = file?.content ?? "";
  const language = languageOf(file?.path ?? "");

  // The highlighter is only for this tab, so only a member's browser loads it.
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
      <Toolbar className="stage-bar" accessibleLabel="Code">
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
      <div className="code pro-code">
        {/* biome-ignore lint/a11y/noNoninteractiveTabindex: keyboard users scroll long code */}
        <pre className="pro-source" tabIndex={0}>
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
