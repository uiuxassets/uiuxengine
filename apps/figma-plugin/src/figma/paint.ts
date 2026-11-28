/**
 * Figma caches the resolved value of a variable-bound paint in the paint itself, and draws that
 * cache. It doesn't refresh the cache on existing nodes when a binding is rewritten, so the plugin
 * writes the resolved values itself and checks them when reading.
 */

export interface ResolvedPaint {
  color: RGB;
  opacity: number;
}

export function resolvePaint(variable: Variable, consumer: SceneNode): ResolvedPaint {
  const { value } = variable.resolveForConsumer(consumer);
  if (typeof value === "object" && value !== null && "r" in value) {
    return {
      color: { r: value.r, g: value.g, b: value.b },
      opacity: "a" in value ? value.a : 1,
    };
  }
  return { color: { r: 0, g: 0, b: 0 }, opacity: 1 };
}

function close(a: number, b: number): boolean {
  return Math.abs(a - b) < 0.002;
}

/** Whether a paint is bound to the variable and its cached color matches the resolved value. */
export function isCurrentPaint(paint: Paint, variable: Variable, consumer: SceneNode): boolean {
  if (paint.type !== "SOLID" || paint.boundVariables?.color?.id !== variable.id) return false;
  const expected = resolvePaint(variable, consumer);
  return (
    close(paint.color.r, expected.color.r) &&
    close(paint.color.g, expected.color.g) &&
    close(paint.color.b, expected.color.b) &&
    close(paint.opacity ?? 1, expected.opacity)
  );
}

/** Whether any bound paint in the list has a cached color that no longer matches its variable. */
export function hasStalePaint(
  paints: readonly Paint[] | symbol,
  consumer: SceneNode,
  variableById: (id: string) => Variable | undefined,
): boolean {
  if (!Array.isArray(paints)) return false;
  return (paints as readonly Paint[]).some((paint) => {
    const id = paint.type === "SOLID" ? paint.boundVariables?.color?.id : undefined;
    const variable = id ? variableById(id) : undefined;
    return variable !== undefined && !isCurrentPaint(paint, variable, consumer);
  });
}
