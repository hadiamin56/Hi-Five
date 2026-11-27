import { Product } from '@hifive/contracts';
import { PATHS } from '@hifive/publishing';
import { HttpError, E } from '../errors';
import type { Actor, Deps } from '../types';
import { audit, b64, need, slugify } from './guard';

type P = Product & { rev: number; updatedAt: string };
const parse = (v: unknown) => { const r = Product.safeParse(v); if (!r.success) throw new HttpError('validation_failed', 'Product is invalid', r.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message }))); return r.data; };
const strip = (p: P): Product => { const { rev: _r, updatedAt: _u, ...rest } = p; return rest; };

export interface ListQuery { status?: 'active' | 'hidden' | 'archived'; categoryId?: string; q?: string; sort?: 'order' | 'name' | 'updatedAt'; dir?: 'asc' | 'desc'; limit?: number; cursor?: string }

export async function listProducts(d: Deps, a: Actor, q: ListQuery) {
  need(a, 'products:write');
  const sort = q.sort ?? 'order'; const dir = q.dir ?? 'asc'; const limit = Math.min(q.limit ?? 25, 100);
  const where: [string, '==', unknown][] = []; if (q.status) where.push(['status', '==', q.status]); if (q.categoryId) where.push(['categoryId', '==', q.categoryId]);
  const startAfter = q.cursor ? b64.dec<unknown[]>(q.cursor) ?? undefined : undefined;
  const needle = q.q?.trim().toLowerCase();
  const items: P[] = []; let cursor = startAfter; let more = true;
  // q has no Firestore equivalent for substring search; scan bounded windows and filter (product catalogue is small by design).
  for (let i = 0; i < 4 && items.length < limit + 1 && more; i++) {
    const rows = await d.store.query('products', { where, orderBy: [[sort, dir], ['id', 'asc']], limit: needle ? 100 : limit + 1, startAfter: cursor });
    more = rows.length === (needle ? 100 : limit + 1);
    for (const r of rows) { const p = r.data as unknown as P; if (!needle || `${p.name} ${p.summary} ${p.id}`.toLowerCase().includes(needle)) items.push(p); cursor = [p[sort as keyof P], p.id]; }
    if (!needle) break;
  }
  const page = items.slice(0, limit); const last = page.at(-1);
  return { items: page, nextCursor: items.length > limit && last ? b64.enc([last[sort as keyof P], last.id]) : null };
}

export async function getProduct(d: Deps, a: Actor, id: string) { need(a, 'products:write'); const p = await d.store.get(PATHS.product(id)); if (!p) throw E.notFound('Product'); return p as unknown as P; }

async function uniqueId(d: Deps, base: string) { let id = base; for (let i = 2; await d.store.get(PATHS.product(id)); i++) id = `${base}-${i}`.slice(0, 80); return id; }

export async function createProduct(d: Deps, a: Actor, input: unknown) {
  need(a, 'products:write');
  const draft = { ...(input as object) } as Record<string, unknown>;
  const count = (await d.store.query('products', { orderBy: [['order', 'desc']], limit: 1 }))[0]?.data.order as number | undefined;
  draft.id = await uniqueId(d, slugify(String(draft.id ?? draft.name ?? '')));
  draft.order = (count ?? 0) + 1; draft.status ??= 'hidden';
  const p = parse(draft); const at = d.now().toISOString();
  await d.store.set(PATHS.product(p.id), { ...p, rev: 1, updatedAt: at } as never);
  await audit(d, a, 'product.create', p.id);
  return { ...p, rev: 1, updatedAt: at };
}

export async function updateProduct(d: Deps, a: Actor, id: string, rev: number, input: unknown) {
  need(a, 'products:write');
  const p = parse({ ...(input as object), id }); const at = d.now().toISOString();
  const out = await d.store.transaction(async (tx) => {
    const cur = (await tx.get(PATHS.product(id))) as P | null; if (!cur) throw E.notFound('Product');
    if (cur.rev !== rev) throw new HttpError('conflict', 'This product was changed elsewhere. Reload and try again.', { currentRev: cur.rev });
    tx.set(PATHS.product(id), { ...p, order: cur.order, rev: rev + 1, updatedAt: at } as never);
    return { ...p, order: cur.order, rev: rev + 1, updatedAt: at };
  });
  await audit(d, a, 'product.update', id); return out;
}

export async function duplicateProduct(d: Deps, a: Actor, id: string) {
  const src = strip(await getProduct(d, a, id));
  return createProduct(d, a, { ...src, id: `${src.id}-copy`, name: `${src.name} (copy)`, status: 'hidden' });
}

export async function setStatus(d: Deps, a: Actor, ids: string[], action: 'hide' | 'show' | 'archive' | 'restore') {
  need(a, 'products:write');
  const status = { hide: 'hidden', show: 'active', archive: 'archived', restore: 'hidden' }[action]; const at = d.now().toISOString();
  await d.store.transaction(async (tx) => {
    for (const id of ids) { const cur = (await tx.get(PATHS.product(id))) as P | null; if (!cur) throw E.notFound(`Product ${id}`); if (action === 'restore' && cur.status !== 'archived') continue; tx.update(PATHS.product(id), { status, rev: cur.rev + 1, updatedAt: at }); }
  });
  await audit(d, a, `product.${action}`, ids.join(','), { count: ids.length });
  return { updated: ids.length };
}

export async function reorder(d: Deps, a: Actor, ids: string[]) {
  need(a, 'products:write');
  if (new Set(ids).size !== ids.length) throw new HttpError('bad_request', 'Duplicate ids');
  await d.store.transaction(async (tx) => { for (const [i, id] of ids.entries()) { if (!(await tx.get(PATHS.product(id)))) throw E.notFound(`Product ${id}`); tx.update(PATHS.product(id), { order: i + 1 }); } });
  await audit(d, a, 'product.reorder', `${ids.length} items`); return { updated: ids.length };
}

/** Hard delete is only allowed for archived products (archive = recoverable, delete = permanent). */
export async function removeProduct(d: Deps, a: Actor, id: string) {
  need(a, 'products:write'); const p = await getProduct(d, a, id);
  if (p.status !== 'archived') throw new HttpError('conflict', 'Archive the product before deleting it permanently.');
  await d.store.delete(PATHS.product(id)); await audit(d, a, 'product.delete', id); return { deleted: id };
}
