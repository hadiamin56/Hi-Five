export type Path = (string | number)[];
export const toPath = (s: string): Path => s.split('.').map((p) => (/^\d+$/.test(p) ? Number(p) : p));
export const getIn = (o: unknown, p: Path): unknown => p.reduce<unknown>((x, k) => (x == null ? undefined : (x as Record<string | number, unknown>)[k]), o);
export function setIn<T>(o: T, p: Path, v: unknown): T {
  if (!p.length) return v as T;
  const [k, ...rest] = p as [string | number, ...Path];
  const base = (Array.isArray(o) ? [...o] : { ...(o as object) }) as Record<string | number, unknown>;
  base[k] = setIn(base[k], rest, v); return base as T;
}
/** WCAG relative luminance contrast ratio between two #rrggbb colours. */
export function contrast(a: string, b: string): number {
  const L = (h: string) => { const [r, g, bl] = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)); return 0.2126 * r! + 0.7152 * g! + 0.0722 * bl!; };
  const [x, y] = [L(a), L(b)].sort((m, n) => n - m); return (x! + 0.05) / (y! + 0.05);
}
