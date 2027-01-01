declare const process: { env: { NODE_ENV?: string } };

/** True unless the bundler replaced `process.env.NODE_ENV` with "production". */
export const isDev: boolean = (() => {
  try {
    return process.env.NODE_ENV !== "production";
  } catch {
    return true;
  }
})();

const warned = new Set<string>();

export function warnOnce(message: string): void {
  if (!isDev || warned.has(message)) return;
  warned.add(message);
  console.warn(`[uiuxengine] ${message}`);
}

/**
 * Whether a label may name a control, for the warnings about one without a name. Browsers find a
 * control's labels only in the document, so one that has left it, as when a host swaps a page before
 * effects run, can't be judged.
 */
export function mayHaveLabel(
  control: (HTMLElement & { readonly labels: NodeListOf<HTMLLabelElement> | null }) | null,
  counts: (label: HTMLLabelElement) => boolean = () => true,
): boolean {
  return !control?.isConnected || [...(control.labels ?? [])].some(counts);
}
