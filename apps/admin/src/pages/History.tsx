import { useState } from 'react';
import { Confirm, Spinner, fmtDate, toast } from '../components/ui';
import { api, newKey } from '../lib/api';
import { errText, qk, useAct, useMe } from '../lib/queries';
import { useQuery } from '@tanstack/react-query';

interface Rev { version: number; kind: 'publish' | 'restore'; at: string; author: string; note: string; hash: string }
export default function History() {
  const me = useMe().data; const q = useQuery({ queryKey: qk.revisions, queryFn: () => api<{ active: number | null; items: Rev[] }>('/v1/admin/revisions') });
  const [target, setTarget] = useState<Rev | null>(null); const [key] = useState(newKey());
  const restore = useAct((v: number) => api(`/v1/admin/revisions/${v}/restore`, { method: 'POST', body: { idempotencyKey: `${key}-${v}` } }), [qk.revisions, qk.status], () => { toast.ok('Rolled back. The site refreshes shortly.'); setTarget(null); });
  const load = useAct((v: number) => api(`/v1/admin/revisions/${v}/load`, { method: 'POST' }), [qk.draft], () => { toast.ok('Loaded into the draft. Reloading the editor…'); setTimeout(() => location.assign('/admin/editor'), 600); });
  return (
    <div className="grid gap-4"><h1 className="text-2xl">Publish history</h1>
      <p className="text-ink-soft">Every publish is an immutable snapshot. Rolling back activates an old snapshot as a new version, so history is never rewritten.</p>
      {q.isPending ? <Spinner /> : <ol className="grid gap-2" aria-label="Versions">{q.data?.items.map((r) => (
        <li key={r.version} className="card flex flex-wrap items-center gap-3 p-3"><b className="w-14 text-lg">v{r.version}</b>{r.version === q.data!.active && <span className="chip">Live</span>}<span className="chip chip-gray">{r.kind}</span><span className="text-sm text-ink-soft">{fmtDate(r.at)} · {r.author}{r.note ? ` · ${r.note}` : ''}</span>
          <div className="ml-auto flex gap-2">{me?.role === 'owner' && r.version !== q.data!.active && <button className="btn" onClick={() => setTarget(r)}>Roll back to this</button>}<button className="btn" onClick={() => load.mutate(r.version, { onError: (e) => toast.err(errText(e)) })}>Edit this version</button></div></li>))}</ol>}
      <Confirm open={!!target} title={`Roll back to v${target?.version}?`} body={<p>The live site will switch to the content published on {fmtDate(target?.at)}. Your current draft is untouched.</p>} confirmLabel="Roll back now" busy={restore.isPending} onCancel={() => setTarget(null)} onConfirm={() => target && restore.mutate(target.version, { onError: (e) => toast.err(errText(e)) })} />
    </div>
  );
}
