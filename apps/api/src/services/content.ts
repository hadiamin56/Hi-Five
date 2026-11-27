import { DraftContent, composeContent, type Product } from '@hifive/contracts';
import { PATHS, loadFullDraft, type DraftDoc, type SiteState } from '@hifive/publishing';
import { HttpError, E } from '../errors';
import type { Actor, Deps } from '../types';
import { need } from './guard';

export async function getDraft(d: Deps, a: Actor) {
  need(a, 'content:write');
  const doc = (await d.store.get(PATHS.draft)) as DraftDoc | null;
  if (!doc) throw E.notFound('Draft');
  const rows = await d.store.query('products', { orderBy: [['order', 'asc']] });
  const state = (await d.store.get(PATHS.state)) as SiteState | null;
  return { version: doc.version, updatedAt: doc.updatedAt, updatedBy: doc.updatedBy, content: composeContent(doc.content, rows.map((r) => r.data as unknown as Product)), published: state };
}

export async function putDraft(d: Deps, a: Actor, body: { baseVersion: number; content: unknown }) {
  need(a, 'content:write');
  const parsed = DraftContent.safeParse(body.content);
  if (!parsed.success) throw new HttpError('validation_failed', 'Draft content is invalid', parsed.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })));
  const at = d.now().toISOString();
  return d.store.transaction(async (tx) => {
    const cur = (await tx.get(PATHS.draft)) as DraftDoc | null;
    if (!cur) throw E.notFound('Draft');
    if (cur.version !== body.baseVersion) throw new HttpError('conflict', 'The draft was changed by someone else. Reload to merge.', { currentVersion: cur.version, updatedBy: cur.updatedBy });
    const version = cur.version + 1;
    tx.set(PATHS.draft, { version, content: parsed.data, updatedAt: at, updatedBy: a.email } as never);
    return { version, updatedAt: at };
  });
}

export const fullDraft = (d: Deps) => loadFullDraft(d.store);
