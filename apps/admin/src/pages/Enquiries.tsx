import { useState } from 'react';
import { Confirm, Empty, Spinner, fmtDate, toast, useDebounced } from '../components/ui';
import { api, API } from '../lib/api';
import { errText, useAct, useEnquiries, useMe, type EnquiryRow } from '../lib/queries';

const STATUS = ['new', 'contacted', 'closed', 'spam'] as const;
export default function Enquiries() {
  const me = useMe().data; const [status, setStatus] = useState(''); const [q, setQ] = useState(''); const dq = useDebounced(q);
  const list = useEnquiries({ status, q: dq }); const rows = list.data?.pages.flatMap((p) => p.items) ?? []; const [open, setOpen] = useState<string | null>(null); const [erase, setErase] = useState<EnquiryRow | null>(null);
  const set = useAct((a: { id: string; status: string }) => api(`/v1/admin/enquiries/${a.id}`, { method: 'PATCH', body: { status: a.status } }), [['enquiries']]);
  const rm = useAct((id: string) => api(`/v1/admin/enquiries/${id}`, { method: 'DELETE' }), [['enquiries']], () => { toast.ok('Enquiry erased'); setErase(null); });
  const exportCsv = async () => { try { const r = await fetch(`${API}/v1/admin/enquiries.csv`, { credentials: 'include' }); if (!r.ok) throw new Error('Export not permitted'); const u = URL.createObjectURL(await r.blob()); const a = document.createElement('a'); a.href = u; a.download = 'enquiries.csv'; a.click(); URL.revokeObjectURL(u); } catch (e) { toast.err(errText(e)); } };
  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2"><h1 className="text-2xl">Enquiries</h1>{me?.role === 'owner' && <button className="btn" onClick={exportCsv}>Export CSV</button>}</div>
      <div className="card flex flex-wrap gap-2 p-3"><div className="flex flex-wrap gap-1" role="group" aria-label="Status filter">{['', ...STATUS].map((s) => <button key={s} aria-pressed={status === s} onClick={() => setStatus(s)} className={`min-h-9 rounded-full border px-3 text-[13px] font-semibold capitalize ${status === s ? 'border-primary bg-primary text-white' : 'border-line'}`}>{s || 'All'}</button>)}</div><input className="inp min-w-48 flex-1" type="search" aria-label="Search enquiries" placeholder="Search name, phone, message…" value={q} onChange={(e) => setQ(e.target.value)} /></div>
      {list.isPending ? <Spinner /> : !rows.length ? <Empty>No enquiries here.</Empty> : (
        <ul className="grid gap-2" role="list">{rows.map((e) => (
          <li key={e.id} className="card p-3"><button className="flex w-full flex-wrap items-center gap-x-3 gap-y-1 text-left" aria-expanded={open === e.id} onClick={() => setOpen(open === e.id ? null : e.id)}><b>{e.name}</b><span className={`chip ${e.status === 'new' ? '' : e.status === 'spam' ? 'chip-warn' : 'chip-gray'}`}>{e.status}</span><span className="text-sm text-ink-soft">{e.topic}</span><span className="ml-auto text-xs text-ink-soft">{fmtDate(e.createdAt)}</span></button>
            {open === e.id && <div className="mt-3 grid gap-3 border-t border-line pt-3"><p className="whitespace-pre-wrap">{e.message}</p>
              <p className="text-sm"><a className="font-semibold text-primary underline" href={`tel:${e.phone.replace(/[^\d+]/g, '')}`}>{e.phone}</a>{e.email && <> · <a className="font-semibold text-primary underline" href={`mailto:${e.email}`}>{e.email}</a></>}{e.productId && <> · product: {e.productId}</>}</p>
              <div className="flex flex-wrap items-center gap-2"><label className="text-[13px] font-semibold text-ink-soft">Status <select className="inp ml-1 !w-auto" value={e.status} onChange={(x) => set.mutate({ id: e.id, status: x.target.value }, { onError: (er) => toast.err(errText(er)) })}>{STATUS.map((s) => <option key={s}>{s}</option>)}</select></label>
                <a className="btn" href={`https://wa.me/${e.phone.replace(/\D/g, '').replace(/^(\d{10})$/, '91$1')}`} target="_blank" rel="noopener">Reply on WhatsApp</a>{me?.role === 'owner' && <button className="btn btn-danger ml-auto" onClick={() => setErase(e)}>Erase…</button>}</div></div>}</li>))}</ul>)}
      {list.hasNextPage && <button className="btn justify-self-center" onClick={() => list.fetchNextPage()}>Load more</button>}
      <Confirm open={!!erase} danger title="Erase this enquiry?" body={<p>This permanently deletes {erase?.name}’s personal data (e.g. a deletion request). It cannot be recovered.</p>} confirmLabel="Erase permanently" busy={rm.isPending} onCancel={() => setErase(null)} onConfirm={() => erase && rm.mutate(erase.id, { onError: (e) => toast.err(errText(e)) })} />
    </div>
  );
}
