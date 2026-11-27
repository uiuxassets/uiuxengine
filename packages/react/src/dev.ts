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
