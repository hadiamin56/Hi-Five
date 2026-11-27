import { Product } from '@hifive/contracts';
import { defaultContent } from '@hifive/contracts/defaults';
import { Sheet } from '@hifive/ui';
import { useState } from 'react';
import { SchemaForm } from '../components/SchemaForm';
import { Confirm, Empty, Spinner, toast, useDebounced } from '../components/ui';
import { api, ApiError } from '../lib/api';
import { errText, useAct, useProducts, type ProductRow } from '../lib/queries';
import { thumb } from '../lib/images';

const CATS = defaultContent.categories;
const AV = { 'in-season': 'Available', 'pre-booking': 'Pre-booking', 'out-of-stock': 'Out of stock' } as const;
const price = (p: ProductRow) => (p.pricing.mode === 'fixed' ? `₹${p.pricing.amountInr.toLocaleString('en-IN')} / ${p.pricing.unit}` : 'Ask on WhatsApp');
const NEW: Partial<ProductRow> = { name: '', categoryId: 'apple', summary: '', description: '', highlights: [], image: { id: 'apple-gala', alt: '', width: 1000, height: 1250 }, pricing: { mode: 'ask' }, availability: 'pre-booking', status: 'hidden' };

export default function Products() {
  const [f, setF] = useState({ status: '', categoryId: '', q: '', sort: 'order', dir: 'asc' }); const dq = useDebounced(f.q);
  const list = useProducts({ ...f, q: dq }); const rows = list.data?.pages.flatMap((p) => p.items) ?? [];
  const [sel, setSel] = useState<Set<string>>(new Set()); const [edit, setEdit] = useState<Partial<ProductRow> | null>(null); const [del, setDel] = useState<ProductRow | null>(null); const [reorder, setReorder] = useState(false);
  const inv = [['products'], ['draft']] as const;
  const bulk = useAct((a: { ids: string[]; action: 'hide' | 'show' | 'archive' | 'restore' }) => api('/v1/admin/products/bulk', { method: 'POST', body: a }), inv);
  const dup = useAct((id: string) => api(`/v1/admin/products/${id}/duplicate`, { method: 'POST' }), inv, () => toast.ok('Duplicated as a hidden product'));
  const rm = useAct((id: string) => api(`/v1/admin/products/${id}`, { method: 'DELETE' }), inv, () => { toast.ok('Deleted permanently'); setDel(null); });
  const run = (ids: string[], action: 'hide' | 'show' | 'archive' | 'restore', undo?: 'hide' | 'show' | 'archive' | 'restore') => bulk.mutate({ ids, action }, { onSuccess: () => { setSel(new Set()); toast.ok(`${ids.length} ${action}d`, undo ? { label: 'Undo', run: () => bulk.mutate({ ids, action: undo }) } : undefined); }, onError: (e) => toast.err(errText(e)) });
  const toggle = (id: string) => setSel((s) => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n; });
  const all = rows.length > 0 && rows.every((r) => sel.has(r.id)); const ids = [...sel];
  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2"><h1 className="text-2xl">Products</h1><div className="flex gap-2"><button className="btn" onClick={() => setReorder(true)}>Reorder</button><button className="btn btn-primary" onClick={() => setEdit(NEW)}>+ Add product</button></div></div>
      <div className="card grid gap-2 p-3 md:grid-cols-[1fr_150px_190px_150px]">
        <input className="inp" type="search" aria-label="Search products" placeholder="Search name or summary…" value={f.q} onChange={(e) => setF({ ...f, q: e.target.value })} />
        <select className="inp" aria-label="Status" value={f.status} onChange={(e) => setF({ ...f, status: e.target.value })}><option value="">All statuses</option><option value="active">Live</option><option value="hidden">Hidden</option><option value="archived">Archived</option></select>
        <select className="inp" aria-label="Category" value={f.categoryId} onChange={(e) => setF({ ...f, categoryId: e.target.value })}><option value="">All categories</option>{CATS.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
        <select className="inp" aria-label="Sort" value={`${f.sort}:${f.dir}`} onChange={(e) => { const [sort, dir] = e.target.value.split(':'); setF({ ...f, sort: sort!, dir: dir! }); }}><option value="order:asc">Manual order</option><option value="name:asc">Name A–Z</option><option value="updatedAt:desc">Recently edited</option></select>
      </div>
      {sel.size > 0 && <div className="card sticky top-14 z-20 flex flex-wrap items-center gap-2 p-2 md:top-2" role="region" aria-label="Bulk actions"><b className="px-2">{sel.size} selected</b>
        <button className="btn" onClick={() => run(ids, 'show', 'hide')}>Make live</button><button className="btn" onClick={() => run(ids, 'hide', 'show')}>Hide</button><button className="btn btn-danger" onClick={() => run(ids, 'archive', 'restore')}>Archive</button><button className="btn" onClick={() => run(ids, 'restore')}>Restore</button><button className="btn ml-auto" onClick={() => setSel(new Set())}>Clear</button></div>}
      {list.isPending ? <Spinner /> : rows.length === 0 ? <Empty>No products match.</Empty> : (
        <div className="card overflow-hidden"><table className="w-full text-left"><thead className="hidden bg-[#f7f4ea] text-[13px] text-ink-soft md:table-header-group"><tr><th className="w-12 p-3"><input type="checkbox" className="size-5" aria-label="Select all" checked={all} onChange={() => setSel(all ? new Set() : new Set(rows.map((r) => r.id)))} /></th><th>Product</th><th>Category</th><th>Price</th><th>Status</th><th className="p-3 text-right">Actions</th></tr></thead>
          <tbody className="divide-y divide-line">{rows.map((p) => (
            <tr key={p.id} className="grid grid-cols-[44px_1fr] items-center gap-x-2 p-3 md:table-row md:p-0"><td className="md:p-3"><input type="checkbox" className="size-5" aria-label={`Select ${p.name}`} checked={sel.has(p.id)} onChange={() => toggle(p.id)} /></td>
              <td className="py-2"><div className="flex items-center gap-3"><img src={thumb(p.image.id, p.image.width, 96)} alt="" width="44" height="55" className="h-14 w-11 rounded-md bg-primary-soft object-cover" loading="lazy" /><div><button className="text-left font-semibold underline-offset-2 hover:underline" onClick={() => setEdit(p)}>{p.name}</button><p className="text-xs text-ink-soft md:hidden">{price(p)} · {AV[p.availability]}</p></div></div></td>
              <td className="hidden text-ink-soft md:table-cell">{CATS.find((c) => c.id === p.categoryId)?.name ?? p.categoryId}</td><td className="hidden md:table-cell">{price(p)}</td>
              <td className="col-span-2 py-1 md:table-cell"><span className={`chip ${p.status === 'active' ? '' : p.status === 'hidden' ? 'chip-gray' : 'chip-warn'}`}>{p.status === 'active' ? 'Live' : p.status}</span></td>
              <td className="col-span-2 flex flex-wrap justify-end gap-1 md:table-cell md:p-3 md:text-right">
                <button className="btn !min-h-9" onClick={() => setEdit(p)}>Edit</button><button className="btn !min-h-9" onClick={() => dup.mutate(p.id)}>Duplicate</button>
                {p.status === 'archived' ? <><button className="btn !min-h-9" onClick={() => run([p.id], 'restore')}>Restore</button><button className="btn btn-danger !min-h-9" onClick={() => setDel(p)}>Delete…</button></> : <button className="btn !min-h-9" onClick={() => run([p.id], p.status === 'active' ? 'hide' : 'show', p.status === 'active' ? 'show' : 'hide')}>{p.status === 'active' ? 'Hide' : 'Make live'}</button>}
                {p.status !== 'archived' && <button className="btn btn-danger !min-h-9" onClick={() => run([p.id], 'archive', 'restore')}>Archive</button>}</td></tr>))}</tbody></table>
          {list.hasNextPage && <div className="p-3 text-center"><button className="btn" onClick={() => list.fetchNextPage()} disabled={list.isFetchingNextPage}>{list.isFetchingNextPage ? 'Loading…' : 'Load more'}</button></div>}</div>)}
      <Editor value={edit} onClose={() => setEdit(null)} />
      <ReorderSheet open={reorder} onClose={() => setReorder(false)} />
      <Confirm open={!!del} danger title="Delete permanently?" body={<p>“{del?.name}” will be deleted forever. Archive it instead if you might need it again.</p>} confirmLabel="Delete forever" busy={rm.isPending} onCancel={() => setDel(null)} onConfirm={() => del && rm.mutate(del.id, { onError: (e) => toast.err(errText(e)) })} />
    </div>
  );
}

function Editor({ value, onClose }: { value: Partial<ProductRow> | null; onClose: () => void }) {
  const [form, setForm] = useState<Partial<ProductRow> | null>(null); const [key, setKey] = useState<unknown>(null);
  if (value !== key) { setKey(value); setForm(value); }
  const isNew = !form?.id; const body = form ? Object.fromEntries(Object.entries(form).filter(([k]) => !['rev', 'updatedAt'].includes(k))) : {};
  const check = Product.safeParse({ id: 'x', order: 1, ...body, ...(isNew ? {} : {}) }); const issues = check.success ? {} : Object.fromEntries(check.error.issues.map((i) => [i.path.join('.'), i.message]));
  const save = useAct(() => isNew ? api('/v1/admin/products', { method: 'POST', body }) : api(`/v1/admin/products/${form!.id}`, { method: 'PUT', body: { rev: form!.rev, product: body } }), [['products'], ['draft']], () => { toast.ok('Saved to draft'); onClose(); });
  return (
    <Sheet open={!!value} onOpenChange={(o) => !o && onClose()} title={isNew ? 'New product' : `Edit: ${form?.name ?? ''}`} side="center">
      {form && <div className="mt-3 grid gap-4"><SchemaForm schema={Product} value={form} onChange={(v) => setForm(v as ProductRow)} issues={issues} />
        <div className="sticky bottom-0 flex justify-end gap-2 bg-paper py-2"><button className="btn" onClick={onClose}>Cancel</button><button className="btn btn-primary" disabled={!check.success || save.isPending} onClick={() => save.mutate(undefined, { onError: (e) => toast.err(errText(e) + (e instanceof ApiError && e.status === 409 ? ' Close and reopen to get the latest.' : '')) })}>{save.isPending ? 'Saving…' : 'Save'}</button></div></div>}
    </Sheet>
  );
}

function ReorderSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const list = useProducts({ sort: 'order', dir: 'asc' }); const [order, setOrder] = useState<ProductRow[] | null>(null); const [drag, setDrag] = useState<number | null>(null);
  const rows = order ?? list.data?.pages.flatMap((p) => p.items) ?? [];
  const save = useAct((ids: string[]) => api('/v1/admin/products/reorder', { method: 'POST', body: { ids } }), [['products'], ['draft']], () => { toast.ok('Order saved'); setOrder(null); onClose(); });
  const mv = (a: number, b: number) => { if (b < 0 || b >= rows.length) return; const n = [...rows]; const [m] = n.splice(a, 1); n.splice(b, 0, m!); setOrder(n); };
  return (
    <Sheet open={open} onOpenChange={(o) => { if (!o) { setOrder(null); onClose(); } }} title="Reorder products" side="center">
      <p className="mt-1 text-sm text-ink-soft">Drag, or use the arrows. {list.hasNextPage && 'Load every product first to reorder them all.'}</p>
      <ul className="mt-3 grid gap-1" role="list">{rows.map((p, i) => <li key={p.id} draggable onDragStart={() => setDrag(i)} onDragOver={(e) => e.preventDefault()} onDrop={() => { if (drag !== null) mv(drag, i); setDrag(null); }} className="flex items-center gap-2 rounded-lg border border-line bg-white p-1.5"><span aria-hidden className="px-1 text-ink-soft">⋮⋮</span><span className="flex-1 truncate">{p.name}</span><button className="btn size-9 !min-h-9 !p-0" aria-label={`Move ${p.name} up`} onClick={() => mv(i, i - 1)}>↑</button><button className="btn size-9 !min-h-9 !p-0" aria-label={`Move ${p.name} down`} onClick={() => mv(i, i + 1)}>↓</button></li>)}</ul>
      {list.hasNextPage && <button className="btn mt-2" onClick={() => list.fetchNextPage()}>Load more</button>}
      <div className="mt-4 flex justify-end gap-2"><button className="btn" onClick={() => { setOrder(null); onClose(); }}>Cancel</button><button className="btn btn-primary" disabled={!order || save.isPending || !!list.hasNextPage} onClick={() => save.mutate(rows.map((r) => r.id), { onError: (e) => toast.err(errText(e)) })}>Save order</button></div>
    </Sheet>
  );
}
