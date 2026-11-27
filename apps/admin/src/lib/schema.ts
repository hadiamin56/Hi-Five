import type { ZodTypeAny } from 'zod';

type Def = { typeName: string; innerType?: ZodTypeAny; schema?: ZodTypeAny; type?: ZodTypeAny; shape?: () => Record<string, ZodTypeAny>; checks?: { kind: string; value?: number; regex?: RegExp }[]; values?: string[]; options?: ZodTypeAny[] | Map<string, ZodTypeAny>; discriminator?: string; value?: unknown; defaultValue?: () => unknown };
export const def = (s: ZodTypeAny): Def => (s as unknown as { _def: Def })._def;
export const isOptional = (s: ZodTypeAny) => ['ZodOptional', 'ZodDefault'].includes(def(s).typeName);

/** Strip Optional/Default/Nullable/Effects wrappers to reach the structural type. */
export function unwrap(s: ZodTypeAny): ZodTypeAny {
  const d = def(s);
  if (['ZodOptional', 'ZodNullable', 'ZodDefault'].includes(d.typeName)) return unwrap(d.innerType!);
  if (d.typeName === 'ZodEffects') return unwrap(d.schema!);
  return s;
}
export const kind = (s: ZodTypeAny) => def(unwrap(s)).typeName;
export const shapeOf = (s: ZodTypeAny) => def(unwrap(s)).shape?.() ?? {};
export const elementOf = (s: ZodTypeAny) => def(unwrap(s)).type!;
export const maxLen = (s: ZodTypeAny) => def(unwrap(s)).checks?.find((c) => c.kind === 'max')?.value;
export const enumValues = (s: ZodTypeAny) => def(unwrap(s)).values ?? [];
export const isImageRef = (s: ZodTypeAny) => { const k = Object.keys(shapeOf(s)); return kind(s) === 'ZodObject' && ['id', 'alt', 'width', 'height'].every((x) => k.includes(x)); };
export const unionOptions = (s: ZodTypeAny) => { const d = def(unwrap(s)); const o = d.options; return [...((o instanceof Map ? o.values() : o) ?? [])] as ZodTypeAny[]; };
export const discriminator = (s: ZodTypeAny) => def(unwrap(s)).discriminator!;
export const literalOf = (s: ZodTypeAny) => def(unwrap(s)).value as string;

/** Resolve the zod node at a data path (arrays collapse to their element type). */
export function schemaAt(root: ZodTypeAny, path: (string | number)[]): ZodTypeAny | undefined {
  let s: ZodTypeAny | undefined = root;
  for (const k of path) {
    if (!s) return undefined; const t = kind(s);
    s = t === 'ZodObject' ? shapeOf(s)[String(k)] : t === 'ZodArray' ? elementOf(s) : undefined;
  }
  return s;
}
export const emptyFor = (s: ZodTypeAny): unknown => {
  const t = kind(s);
  if (t === 'ZodString') return ''; if (t === 'ZodNumber') return 0; if (t === 'ZodBoolean') return false; if (t === 'ZodArray') return [];
  if (t === 'ZodEnum') return enumValues(s)[0];
  if (t === 'ZodObject') return Object.fromEntries(Object.entries(shapeOf(s)).filter(([, v]) => !isOptional(v)).map(([k, v]) => [k, emptyFor(v)]));
  return undefined;
};
