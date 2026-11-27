import type { MediaAsset } from '@hifive/contracts';
import { Sheet } from '@hifive/ui';
import { useRef, useState } from 'react';
import { Confirm, Empty, Spinner, toast, useDebounced } from '../components/ui';
import { api } from '../lib/api';
import { errText, qk, useAct, useMedia } from '../lib/queries';
import { uploadPhoto } from '../lib/upload';
import { thumb } from '../lib/images';
import { useQueryClient } from '@tanstack/react-query';

export default function Media() {
  const [q, setQ] = useState(''); const dq = useDebounced(q); const m = useMedia(dq); const items = m.data?.pages.flatMap((p) => p.items) ?? [];
  const [pct, setPct] = useState<number | null>(null); const [open, setOpen] = useState<MediaAsset | null>(null); const [del, setDel] = useState<MediaAsset | null>(null); const input = useRef<HTMLInputElement>(null); const qc = useQueryClient();
  const upload = async (files: FileList | null) => { if (!files) return; for (const f of [...files]) { try { setPct(0); await uploadPhoto(f, setPct); toast.ok(`${f.name} uploaded`); } catch (e) { toast.err(`${f.name}: ${errText(e)}`); } } setPct(null); qc.invalidateQueries({ queryKey: ['media'] }); };
  const rm = useAct((id: string) => api(`/v1/admin/media/${id}`, { method: 'DELETE' }), [['media']], () => { toast.ok('Photo deleted'); setDel(null); setOpen(null); });
  const patch = useAct((a: { id: string; alt: string; caption: string }) => api(`/v1/admin/media/${a.id}`, { method: 'PATCH', body: { alt: a.alt, caption: a.caption } }), [['media']], () => toast.ok('Saved'));
  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2"><h1 className="text-2xl">Photos</h1><button className="btn btn-primary" onClick={() => input.current?.click()} disabled={pct !== null}>{pct !== null ? `Uploading ${pct}%` : '+ Upload photos'}</button><input ref={input} type="file" accept="image/jpeg,image/png,image/webp" multiple hidden onChange={(e) => { void upload(e.target.files); e.target.value = ''; }} /></div>
      <input className="inp max-w-md" type="search" placeholder="Search by name, alt text or tag…" aria-label="Search photos" value={q} onChange={(e) => setQ(e.target.value)} />
      <p className="text-sm text-ink-soft">Originals are kept untouched. Optimised WebP/JPEG sizes are generated automatically for the site.</p>
      {m.isPending ? <Spinner /> : !items.length ? <Empty>No photos yet. Upload your first one.</Empty> : (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5" role="list">{items.map((a) => (
          <li key={a.id}><button className="card block w-full overflow-hidden text-left transition-shadow hover:shadow-md" onClick={() => setOpen(a)}>
            <div className="aspect-[4/3] bg-primary-soft">{a.status === 'ready' ? <img src={thumb(a.id, a.width ?? 480, 480, 'webp')} alt="" loading="lazy" className="size-full object-cover" /> : <div className="grid size-full place-items-center"><Spinner /></div>}</div>
            <div className="p-2"><p className="truncate text-sm font-semibold">{a.filename}</p><span className={`chip ${a.status === 'ready' ? '' : a.status === 'failed' ? 'chip-warn' : 'chip-gray'}`}>{a.status}</span>{!a.alt && <span className="chip chip-warn ml-1">no alt</span>}</div></button></li>))}</ul>)}
      {m.hasNextPage && <button className="btn justify-self-center" onClick={() => m.fetchNextPage()}>Load more</button>}
      <Details a={open} onClose={() => setOpen(null)} onSave={(v) => patch.mutate(v)} onDelete={(a) => setDel(a)} />
      <Confirm open={!!del} danger title="Delete this photo?" body={<p>The original and all sizes are removed. If a page or product still uses it, the server will refuse and tell you where.</p>} confirmLabel="Delete" busy={rm.isPending} onCancel={() => setDel(null)} onConfirm={() => del && rm.mutate(del.id, { onError: (e) => { toast.err(errText(e)); setDel(null); } })} />
    </div>
  );
}
function Details({ a, onClose, onSave, onDelete }: { a: MediaAsset | null; onClose: () => void; onSave: (v: { id: string; alt: string; caption: string }) => void; onDelete: (a: MediaAsset) => void }) {
  const [alt, setAlt] = useState(''); const [cap, setCap] = useState(''); const [k, setK] = useState<string | null>(null);
  if (a && a.id !== k) { setK(a.id); setAlt(a.alt); setCap(a.caption); }
  return (
    <Sheet open={!!a} onOpenChange={(o) => !o && onClose()} title={a?.filename ?? 'Photo'} side="center">
      {a && <div className="mt-3 grid gap-3">{a.status === 'ready' && <img src={thumb(a.id, a.width ?? 800, 800, 'webp')} alt="" className="max-h-72 w-full rounded-xl object-contain bg-primary-soft" />}
        <p className="text-sm text-ink-soft">{a.width}×{a.height} · {(a.bytes / 1024 / 1024).toFixed(1)} MB · id {a.id}</p>
        <label className="text-[13px] font-semibold text-ink-soft">Alt text<textarea className="inp mt-1" maxLength={240} value={alt} onChange={(e) => setAlt(e.target.value)} placeholder="Describe the photo for screen readers and search" /></label>
        <label className="text-[13px] font-semibold text-ink-soft">Caption chip<input className="inp mt-1" maxLength={120} value={cap} onChange={(e) => setCap(e.target.value)} /></label>
        <div className="flex justify-between gap-2"><button className="btn btn-danger" onClick={() => onDelete(a)}>Delete</button><button className="btn btn-primary" onClick={() => onSave({ id: a.id, alt, caption: cap })}>Save details</button></div></div>}
    </Sheet>
  );
}
export { qk };
