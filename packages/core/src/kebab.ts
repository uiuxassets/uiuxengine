/** `iconEnd` becomes `icon-end`, for data attributes and CSS classes. */
export function kebab(name: string): string {
  return name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);
}
