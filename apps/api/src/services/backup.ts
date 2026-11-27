import { BackupEnvelope } from '@hifive/contracts';
import { CONTENT_SCHEMA_VERSION, Content, splitContent } from '@hifive/contracts';
import { PATHS, loadFullDraft, type DraftDoc } from '@hifive/publishing';
import { HttpError } from '../errors';
import type { Actor, Deps } from '../types';
import { audit, need } from './guard';

export async function exportBackup(d: Deps, a: Actor) {
  need(a, 'backup:manage');
  const { full } = await loadFullDraft(d.store); const all = await d.store.query('products');
  await audit(d, a, 'backup.export', 'draft');
  return { format: 'hifive-backup' as const, schemaVersion: CONTENT_SCHEMA_VERSION, exportedAt: d.now().toISOString(), content: { ...full, products: all.map((r) => { const { rev: _r, updatedAt: _u, ...p } = r.data; return p; }) } };
}

/** Restores INTO THE DRAFT only (never straight to production). Version-checked and fully schema-validated first. */
export async function importBackup(d: Deps, a: Actor, body: unknown) {
  need(a, 'backup:manage');
  const env = BackupEnvelope.safeParse(body); if (!env.success) throw new HttpError('validation_failed', 'Not a Hi-Five backup file');
  if (env.data.schemaVersion > CONTENT_SCHEMA_VERSION) throw new HttpError('bad_request', `Backup is from a newer version (${env.data.schemaVersion}); upgrade the app first.`);
  if (env.data.schemaVersion < CONTENT_SCHEMA_VERSION) throw new HttpError('bad_request', 'Backup is from an older schema and needs migration.');
  const c = Content.safeParse(env.data.content); if (!c.success) throw new HttpError('validation_failed', 'Backup content is invalid', c.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })));
  const { draft, products } = splitContent(c.data); const at = d.now().toISOString();
  const existing = await d.store.query('products'); const keep = new Set(products.map((p) => p.id));
  await d.store.transaction(async (tx) => {
    const cur = (await tx.get(PATHS.draft)) as DraftDoc | null;
    tx.set(PATHS.draft, { version: (cur?.version ?? 0) + 1, content: draft, updatedAt: at, updatedBy: a.email } as never);
    for (const p of products) tx.set(PATHS.product(p.id), { ...p, rev: 1, updatedAt: at } as never);
    for (const r of existing) if (!keep.has(r.id)) tx.update(PATHS.product(r.id), { status: 'archived', updatedAt: at }); // never destroy: archive
  });
  await audit(d, a, 'backup.import', 'draft', { products: products.length }); return { products: products.length };
}
