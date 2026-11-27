import { Link } from 'react-router-dom';
import { api } from '../lib/api';
import { errText, qk, useAct, useDraft, useEnquiries, useStatus } from '../lib/queries';
import { fmtDate, toast, Spinner } from '../components/ui';
import { useEditor } from '../store/editor';

export default function Dashboard() {
  const status = useStatus(); const draft = useDraft(); const newEnq = useEnquiries({ status: 'new' }); const save = useEditor((s) => s.save);
  const requeue = useAct((id: string) => api(`/v1/admin/publishing/events/${id}/requeue`, { method: 'POST' }), [qk.status], () => toast.ok('Retry queued'));
  const s = status.data; const dead = s?.events.filter((e) => e.status === 'dead') ?? []; const pending = s?.events.filter((e) => e.status !== 'dead') ?? [];
  const unpublished = draft.data && s?.state ? save !== 'saved' && save !== 'idle' : false;
  const n = newEnq.data?.pages[0]?.items.length ?? 0;
  return (
    <div className="grid gap-4">
      <h1 className="text-2xl">Dashboard</h1>
      <section className="grid gap-4 md:grid-cols-3" aria-label="Overview">
        <div className="card p-5"><p className="text-ink-soft">Live website</p>{status.isPending ? <Spinner /> : s?.state ? <><p className="mt-1 text-3xl font-bold">v{s.state.version}</p><p className="text-sm text-ink-soft">Published {fmtDate(s.state.publishedAt)} by {s.state.publishedBy}</p></> : <p className="mt-1 font-semibold">Nothing published yet</p>}</div>
        <div className="card p-5"><p className="text-ink-soft">Draft</p><p className="mt-1 text-3xl font-bold">v{draft.data?.version ?? '–'}</p><p className="text-sm text-ink-soft">{unpublished ? 'Unsaved changes' : `Saved ${fmtDate(draft.data?.updatedAt)}`}</p><Link to="/editor" className="btn btn-primary mt-3">Open visual editor</Link></div>
        <div className="card p-5"><p className="text-ink-soft">New enquiries</p><p className="mt-1 text-3xl font-bold">{n}{newEnq.hasNextPage ? '+' : ''}</p><Link to="/enquiries" className="btn mt-3">Open inbox</Link></div>
      </section>
      <section className="card p-5" aria-labelledby="pub-h"><h2 id="pub-h" className="text-lg">Publishing health</h2>
        {pending.length === 0 && dead.length === 0 && <p className="mt-2 text-primary">✓ All publishing events delivered. The public site is up to date.</p>}
        {pending.map((e) => <p key={e.id} className="mt-2 flex items-center gap-2"><Spinner /> {e.type} is {e.status}{e.attempts ? ` (attempt ${e.attempts})` : ''}{e.lastError ? <span className="chip chip-warn">{e.lastError}</span> : null}</p>)}
        {dead.map((e) => <div key={e.id} role="alert" className="mt-3 flex flex-wrap items-center gap-3 rounded-xl bg-danger-soft p-3"><span className="font-semibold">{e.type} failed after retries: {e.lastError}</span><button className="btn" onClick={() => requeue.mutate(e.id, { onError: (x) => toast.err(errText(x)) })}>Retry now</button></div>)}
        <p className="mt-3 text-sm text-ink-soft">Your content is live as soon as you publish. The storefront then rebuilds automatically (usually under two minutes).</p>
      </section>
    </div>
  );
}
