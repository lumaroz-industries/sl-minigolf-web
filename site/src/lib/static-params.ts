/**
 * Static export needs at least one page per dynamic route, even when a list
 * is empty (no updates yet). The placeholder renders "not found" and is
 * never linked.
 */
export const PLACEHOLDER = "_none";

export function atLeastOne<K extends string>(key: K, slugs: string[]): Array<Record<K, string>> {
  const list = slugs.length ? slugs : [PLACEHOLDER];
  return list.map((s) => ({ [key]: s }) as Record<K, string>);
}
