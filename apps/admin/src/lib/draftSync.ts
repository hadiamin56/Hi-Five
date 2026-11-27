import { DraftContent } from '@hifive/contracts';
import { QueryClient } from '@tanstack/react-query';
import { useEffect, useRef } from 'react';
import { api, ApiError } from './api';
import { qk, useDraft, type DraftRes } from './queries';
import { useEditor } from '../store/editor';

let inflight: Promise<boolean> | undefined;
/** Persist the current draft (optimistic concurrency via baseVersion). Resolves true when saved. */
export function saveDraft(): Promise<boolean> {
  inflight ??= (async () => {
    const s = useEditor.getState(); if (!s.draft || s.save === 'saved' || s.save === 'idle') return true;
    const parsed = DraftContent.safeParse(s.draft);
    if (!parsed.success) { s.setSave('error', 'Fix the highlighted problems to save.'); return false; } // never persist invalid drafts
    s.setSave('saving');
    try { const r = await api<{ version: number }>('/v1/admin/draft', { method: 'PUT', body: { baseVersion: s.version, content: parsed.data } }); useEditor.getState().saved(r.version); return true; }
    catch (e) { if (e instanceof ApiError && e.status === 409) useEditor.getState().setSave('conflict', e.message); else useEditor.getState().setSave('error', e instanceof Error ? e.message : 'Save failed'); return false; }
    finally { inflight = undefined; }
  })();
  return inflight;
}

/** Mounted once in the shell: hydrates the editor store from the server and autosaves with debounce. */
export function useDraftSync(qc: QueryClient) {
  const q = useDraft(); const draft = useEditor((s) => s.draft); const save = useEditor((s) => s.save); const loaded = useRef(false);
  useEffect(() => { if (q.data && !loaded.current) { loaded.current = true; const { products: _p, ...d } = q.data.content; useEditor.getState().load(d, q.data.version); } }, [q.data]);
  useEffect(() => { if (save !== 'dirty') return; const t = setTimeout(() => void saveDraft(), 1500); return () => clearTimeout(t); }, [draft, save]);
  useEffect(() => { const h = (e: BeforeUnloadEvent) => { const s = useEditor.getState().save; if (s === 'dirty' || s === 'saving' || s === 'conflict' || s === 'error') { e.preventDefault(); e.returnValue = ''; } }; addEventListener('beforeunload', h); return () => removeEventListener('beforeunload', h); }, []);
  return { ...q, reload: async () => { const r = await qc.fetchQuery<DraftRes>({ queryKey: qk.draft, queryFn: () => api<DraftRes>('/v1/admin/draft'), staleTime: 0 }); const { products: _p, ...d } = r.content; useEditor.getState().load(d, r.version); } };
}
/** Conflict resolution: keep my edits but rebase onto the server's latest version. */
export async function overwriteWithMine(qc: QueryClient) {
  const mine = useEditor.getState().draft; const r = await api<DraftRes>('/v1/admin/draft'); qc.setQueryData(qk.draft, r);
  useEditor.getState().load(mine!, r.version); useEditor.getState().setSave('dirty'); return saveDraft();
}
