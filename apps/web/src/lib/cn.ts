/**
 * Join class names, dropping falsy entries.
 *
 * Deliberately not `clsx` + `tailwind-merge`: the components here compose
 * classes in one direction (base + variant + an optional caller override) and
 * never fight over the same utility, so conflict resolution would be solving a
 * problem this codebase does not have.
 */
export function cn(...values: Array<string | false | null | undefined>): string {
  return values.filter(Boolean).join(" ");
}
