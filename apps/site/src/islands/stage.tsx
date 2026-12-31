import { Splitter } from "@uiuxengine/react";
import {
  type ReactNode,
  type RefObject,
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";

/** The widths the stage's toolbar offers, in CSS pixels, or `null` for all there is. */
export const STAGE_WIDTHS = { full: null, tablet: 768, phone: 375 } as const;
export type StageWidth = keyof typeof STAGE_WIDTHS;

/** The size a person gave the stage, or `null` for its own. */
export interface StageSize {
  width: number | null;
  height: number | null;
}
export const OWN_SIZE: StageSize = { width: null, height: null };

const MIN_WIDTH = 320;
const MIN_HEIGHT = 220;
const MAX_HEIGHT = 1000;

/** An element's size, measured again whenever it changes. Zero until it's measured. */
function useMeasured(ref: RefObject<HTMLElement | null>) {
  const [size, setSize] = useState({ width: 0, height: 0 });
  useEffect(() => {
    if (!ref.current) return;
    const observer = new ResizeObserver(([entry]) => {
      const box = entry?.contentRect;
      if (box && box.width > 0) {
        setSize({ width: Math.floor(box.width), height: Math.round(box.height) });
      }
    });
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, [ref]);
  return size;
}

/**
 * The box a preview is shown in, whether the page renders it or frames it, with a Splitter over the
 * edges a person can move. `screen` is the element that goes full screen.
 */
export function Stage({
  size,
  onSize,
  screen,
  children,
}: {
  size: StageSize;
  onSize: (size: StageSize) => void;
  screen: RefObject<HTMLDivElement | null>;
  children: ReactNode;
}) {
  const id = useId();
  const area = useRef<HTMLDivElement>(null);
  const available = useMeasured(area).width;
  const { height } = useMeasured(screen);
  const width = Math.min(size.width ?? available, available);

  return (
    <div ref={area}>
      <div className="stage-box" style={size.width === null ? undefined : { width }}>
        <div
          className="stage-frame"
          id={`${id}frame`}
          ref={screen}
          style={size.height === null ? undefined : { height: size.height }}
        >
          {children}
        </div>
        {available > 0 ? (
          <>
            <Splitter
              className="stage-resize-width"
              accessibleLabel="Resize the preview's width"
              aria-controls={`${id}frame`}
              orientation="vertical"
              min={Math.min(MIN_WIDTH, available)}
              max={available}
              step={8}
              value={width}
              valueText={`${width} pixels`}
              onValueChange={({ value }) =>
                onSize({ ...size, width: value >= available ? null : Math.round(value) })
              }
            />
            <Splitter
              className="stage-resize-height"
              accessibleLabel="Resize the preview's height"
              aria-controls={`${id}frame`}
              orientation="horizontal"
              min={MIN_HEIGHT}
              max={MAX_HEIGHT}
              step={8}
              value={size.height ?? height}
              valueText={`${size.height ?? height} pixels`}
              onValueChange={({ value }) => onSize({ ...size, height: Math.round(value) })}
            />
          </>
        ) : null}
      </div>
    </div>
  );
}

export interface ItemImages {
  light: string;
  dark: string;
  width: number;
  height: number;
}

/** A Pro item's light and dark image, of which the page's color mode shows one. */
export function ProImages({ title, images }: { title: string; images: ItemImages }) {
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
 * The address of a preview on the previews' own site. What it shows is in the fragment, so changing
 * it never loads the page again, and nothing else passes between the two sites (ADR 0059).
 */
export function previewAddress(
  preview: string,
  shown: { mode: string; density: string; props: Readonly<Record<string, unknown>> },
): string {
  const { mode, density, props } = shown;
  const set = Object.keys(props).length > 0;
  return `${preview}#mode=${mode}&density=${density}${
    set ? `&props=${encodeURIComponent(JSON.stringify(props))}` : ""
  }`;
}

/**
 * A Pro item's live preview, in a sandboxed frame. Without script, and until the frame can load,
 * the item's image stands in its place.
 */
export function PreviewFrame({
  title,
  images,
  address,
}: {
  title: string;
  images: ItemImages;
  address: string;
}) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [source, setSource] = useState<string>();
  // The first address is the frame's own. Later ones only change its fragment, so it keeps its state.
  const current = useRef(address);
  const follow = useCallback(() => {
    frame.current?.contentWindow?.location.replace(current.current);
  }, []);
  useEffect(() => {
    current.current = address;
    if (source) follow();
  }, [address, source, follow]);
  useEffect(() => setSource(current.current), []);

  if (!source) return <ProImages title={title} images={images} />;
  return (
    <iframe
      ref={frame}
      className="preview-frame"
      src={source}
      title={`${title}, live preview`}
      sandbox="allow-scripts allow-same-origin"
      referrerPolicy="no-referrer"
      onLoad={follow}
    />
  );
}
