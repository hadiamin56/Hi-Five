import { Content, ContentShape, Product, type DraftContent } from '@hifive/contracts';
import { defaultContent } from '@hifive/contracts/defaults';
import { Sheet } from '@hifive/ui';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useMemo, useRef, useState } from 'react';
import { SchemaForm } from '../components/SchemaForm';
import { Spinner, toast } from '../components/ui';
import { api, ApiError, newKey, STOREFRONT } from '../lib/api';
import { overwriteWithMine, saveDraft, useDraftSync } from '../lib/draftSync';
import { contrast, getIn, toPath } from '../lib/paths';
import { errText, qk, useAct, useDraft, type ProductRow } from '../lib/queries';
import { schemaAt } from '../lib/schema';
import { useEditor, type Viewport } from '../store/editor';

const WIDTH: Record<Viewport, number | string> = { desktop: '100%', tablet: 820, mobile: 390 };
const SECTION_FIELDS: Record<string, string | null> = { hero: 'home.hero', stats: 'home.stats', why: 'home.why', journey: 'home.journey', seasonal: 'home.seasonal', cta: 'home.cta', fruit: 'home.fruit', mosaic: 'home.mosaic', packages: 'packages', training: 'home.training', featured: null, visit: null, social: null };
const SECTION_LABEL: Record<string, string> = { hero: 'Hero', stats: 'Stats strip', featured: 'Featured collections', why: 'Why choose us', journey: 'Process carousel', seasonal: 'Seasonal picks', fruit: 'Our fruit strip', mosaic: 'Photo mosaic', packages: 'Ways to work with us', training: 'Training band', visit: 'Visit / map', social: 'Social follow', cta: 'Final call to action' };

function issuesOf(c: unknown) { const r = Content.safeParse(c); return r.success ? {} : Object.fromEntries(r.error.issues.map((i) => [i.path.join('.'), i.message])); }

export default function Editor() {
  const qc = useQueryClient(); const sync = useDraftSync(qc);
  const { draft, save, saveError, selected, page, viewport, past, future } = useEditor(); const ed = useEditor.getState();
  const frame = useRef<HTMLIFrameElement>(null); const [ready, setReady] = useState(false); const [publishOpen, setPublishOpen] = useState(false); const [tab, setTab] = useState<'selection' | 'sections' | 'design'>('selection');
  const products = sync.data?.content.products ?? [];
  const full = useMemo(() => (draft ? ({ ...draft, products } as Content) : null), [draft, products]);
  const issues = useMemo(() => (full ? issuesOf(full) : {}), [full]);
  const nIssues = Object.keys(issues).length;

  // ---- preview bridge: origin AND source validated both ways -------------------
  useEffect(() => {
    const onMsg = (e: MessageEvent) => {
      if (e.origin !== STOREFRONT || e.source !== frame.current?.contentWindow) return;
      const m = e.data as { type: string; path?: string; kind?: string; value?: string };
      if (m.type === 'ready') setReady(true);
      if (m.type === 'select' && m.path) { useEditor.getState().select(m.path); setTab('selection'); }
      if (m.type === 'text-edit' && m.path && typeof m.value === 'string') useEditor.getState().edit(toPath(m.path), m.value);
    };
    addEventListener('message', onMsg); return () => removeEventListener('message', onMsg);
  }, []);
  useEffect(() => { if (ready && full) frame.current?.contentWindow?.postMessage({ type: 'content', content: full, page, selected }, STOREFRONT); }, [ready, full, page, selected]);

  // ---- shortcuts ------------------------------------------------------------------
  useEffect(() => {
    const k = (e: KeyboardEvent) => { const t = e.target as HTMLElement; if (/INPUT|TEXTAREA|SELECT/.test(t.tagName) && !(e.ctrlKey || e.metaKey)) return; if (/INPUT|TEXTAREA/.test(t.tagName)) return; if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); e.shiftKey ? useEditor.getState().redo() : useEditor.getState().undo(); } if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') { e.preventDefault(); useEditor.getState().redo(); } };
    addEventListener('keydown', k); return () => removeEventListener('keydown', k);
  }, []);

  if (sync.isPending || !draft) return <div className="grid min-h-[50dvh] place-items-center"><Spinner /></div>;
  const badge = { idle: ['Saved', 'chip'], saved: ['Saved ✓', 'chip'], dirty: ['Unsaved…', 'chip chip-gray'], saving: ['Saving…', 'chip chip-gray'], conflict: ['Conflict', 'chip chip-warn'], error: ['Not saved', 'chip chip-warn'] }[save]!;
  return (
    <div className="grid gap-3">
      <div className="card sticky top-14 z-20 flex flex-wrap items-center gap-2 p-2 md:top-2" role="toolbar" aria-label="Editor toolbar">
        <div className="flex rounded-lg border border-line p-0.5" role="group" aria-label="Preview size">{(['desktop', 'tablet', 'mobile'] as const).map((v) => <button key={v} aria-pressed={viewport === v} onClick={() => ed.setViewport(v)} className={`min-h-9 rounded-md px-3 text-[13px] font-semibold capitalize ${viewport === v ? 'bg-primary text-white' : ''}`}>{v}</button>)}</div>
        <div className="flex rounded-lg border border-line p-0.5" role="group" aria-label="Page">{(['home', 'shop'] as const).map((v) => <button key={v} aria-pressed={page === v} onClick={() => { ed.setPage(v); ed.select(null); }} className={`min-h-9 rounded-md px-3 text-[13px] font-semibold capitalize ${page === v ? 'bg-primary text-white' : ''}`}>{v}</button>)}</div>
        <button className="btn !min-h-9" onClick={ed.undo} disabled={!past.length} aria-label="Undo">↶ Undo</button>
        <button className="btn !min-h-9" onClick={ed.redo} disabled={!future.length} aria-label="Redo">↷ Redo</button>
        <span className={`${badge[1]} ml-auto`} role="status">{badge[0]}</span>
        {nIssues > 0 && <span className="chip chip-warn" title={Object.values(issues).slice(0, 3).join(' · ')}>{nIssues} issue{nIssues > 1 ? 's' : ''}</span>}
        <button className="btn btn-primary !min-h-9" onClick={async () => { if (await saveDraft()) setPublishOpen(true); else toast.err('Fix problems before publishing'); }} disabled={save === 'conflict'}>Publish…</button>
      </div>

      {save === 'conflict' && (
        <div role="alert" className="card flex flex-wrap items-center gap-3 border-danger p-4"><p className="flex-1 font-semibold text-danger">Someone else saved a newer draft. Your changes have not been saved.</p>
          <button className="btn" onClick={() => sync.reload().then(() => toast.ok('Loaded the latest draft'))}>Discard mine, load latest</button>
          <button className="btn btn-primary" onClick={() => overwriteWithMine(qc).then((ok) => ok && toast.ok('Your version replaced the draft'))}>Keep mine</button></div>
      )}
      {save === 'error' && saveError && <p role="alert" className="card border-danger p-3 text-danger">{saveError}</p>}

      <div className="grid gap-3 lg:grid-cols-[1fr_380px]">
        <div className="card overflow-hidden bg-[#e7e3d3] p-2 md:p-4"><div className="mx-auto overflow-hidden rounded-xl border border-line bg-white shadow-sm transition-[width] duration-300" style={{ width: WIDTH[viewport], maxWidth: '100%' }}>
          <iframe ref={frame} title="Live preview of the public website" src={`${STOREFRONT}/preview`} sandbox="allow-scripts allow-same-origin" referrerPolicy="no-referrer" className="block h-[70dvh] w-full lg:h-[calc(100dvh-170px)]" />
          {!ready && <p className="absolute"><span className="sr-only">Loading preview</span></p>}
        </div><p className="mt-2 text-center text-xs text-ink-soft">Click text, photos, products or buttons to edit. Double-click text to type directly in the page.</p></div>

        <aside className="card min-h-[300px] p-3 lg:max-h-[calc(100dvh-100px)] lg:overflow-y-auto lg:sticky lg:top-2" aria-label="Editing panel">
          <div className="flex rounded-lg border border-line p-0.5" role="tablist">{(['selection', 'sections', 'design'] as const).map((t) => <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)} className={`min-h-9 flex-1 rounded-md text-[13px] font-semibold capitalize ${tab === t ? 'bg-primary text-white' : ''}`}>{t}</button>)}</div>
          <div className="mt-3">{tab === 'selection' ? <Selection draft={draft} products={products} issues={issues} /> : tab === 'sections' ? <Sections draft={draft} /> : <Design draft={draft} />}</div>
        </aside>
      </div>
      <PublishDialog open={publishOpen} onClose={() => setPublishOpen(false)} nIssues={nIssues} issues={issues} />
    </div>
  );
}

function Selection({ draft, products, issues }: { draft: DraftContent; products: Content['products']; issues: Record<string, string> }) {
  const { selected } = useEditor(); const edit = useEditor((s) => s.edit); const select = useEditor((s) => s.select);
  if (!selected) return <p className="p-2 text-ink-soft">Select something on the page to edit it here.</p>;
  if (selected.startsWith('products.')) return <ProductPanel id={selected.slice(9)} fallback={products.find((p) => p.id === selected.slice(9))} />;
  let p = selected;
  if (p.startsWith('categories.')) { const i = draft.categories.findIndex((c) => c.id === p.slice(11)); p = `categories.${i}`; }
  if (p.startsWith('home.sections.')) return <SectionPanel k={p.slice(14)} draft={draft} />;
  const path = toPath(p); const schema = schemaAt(ContentShape, path); const value = getIn(draft, path);
  if (!schema || value === undefined) return <p className="p-2 text-ink-soft">This element is edited under <b>Content</b>.</p>;
  const sub = Object.fromEntries(Object.entries(issues).filter(([k]) => k.startsWith(p)).map(([k, v]) => [k.slice(p.length + 1), v]));
  return (
    <div className="grid gap-3"><div className="flex items-center justify-between"><h2 className="text-base">Edit: {path.at(-1)}</h2><button className="btn !min-h-8 text-xs" onClick={() => select(null)}>Done</button></div>
      <SchemaForm key={p} schema={schema} value={value} onChange={(v) => edit(path, v, p)} issues={sub} label={String(path.at(-1))} /></div>
  );
}

function SectionPanel({ k, draft }: { k: string; draft: DraftContent }) {
  const edit = useEditor((s) => s.edit); const idx = draft.home.sections.findIndex((s) => s.key === k); const s = draft.home.sections[idx]; const field = SECTION_FIELDS[k];
  if (!s) return null; const path = field ? toPath(field) : null;
  return (
    <div className="grid gap-3"><h2 className="text-base">{SECTION_LABEL[k] ?? k}</h2>
      <label className="flex min-h-10 items-center gap-3 font-semibold"><input type="checkbox" className="size-5 accent-[var(--color-primary)]" checked={s.visible} onChange={(e) => edit(['home', 'sections', idx, 'visible'], e.target.checked)} />Show on homepage</label>
      {path ? <SchemaForm schema={schemaAt(ContentShape, path)!} value={getIn(draft, path)} onChange={(v) => edit(path, v, field!)} /> : <p className="text-ink-soft">This section is generated from your categories, contact details and social links (edit them under Content).</p>}
    </div>
  );
}

function Sections({ draft }: { draft: DraftContent }) {
  const edit = useEditor((s) => s.edit); const select = useEditor((s) => s.select); const list = draft.home.sections; const [drag, setDrag] = useState<number | null>(null); const [live, setLive] = useState('');
  const move = (from: number, to: number) => { if (to < 0 || to >= list.length || from === to) return; const n = [...list]; const [m] = n.splice(from, 1); n.splice(to, 0, m!); edit(['home', 'sections'], n, ''); setLive(`${SECTION_LABEL[m!.key]} moved to position ${to + 1}`); };
  return (
    <div><p className="mb-2 text-ink-soft">Drag to reorder, or use the arrows. Toggle to show or hide.</p><p className="sr-only" aria-live="polite">{live}</p>
      <ul className="grid gap-1.5" role="list">{list.map((s, i) => (
        <li key={s.key} draggable onDragStart={() => setDrag(i)} onDragOver={(e) => e.preventDefault()} onDrop={() => { if (drag !== null) move(drag, i); setDrag(null); }} className={`flex items-center gap-1 rounded-lg border border-line bg-white p-1 ${drag === i ? 'opacity-50' : ''}`}>
          <span aria-hidden className="cursor-grab px-2 text-ink-soft">⋮⋮</span>
          <button className={`min-h-9 flex-1 truncate text-left font-semibold ${s.visible ? '' : 'text-ink-soft line-through'}`} onClick={() => select(`home.sections.${s.key}`)}>{SECTION_LABEL[s.key]}</button>
          <button className="btn size-9 !min-h-9 !p-0" aria-label={`Move ${SECTION_LABEL[s.key]} up`} disabled={i === 0} onClick={() => move(i, i - 1)}>↑</button>
          <button className="btn size-9 !min-h-9 !p-0" aria-label={`Move ${SECTION_LABEL[s.key]} down`} disabled={i === list.length - 1} onClick={() => move(i, i + 1)}>↓</button>
          <button className="btn size-9 !min-h-9 !p-0" role="switch" aria-checked={s.visible} aria-label={`Show ${SECTION_LABEL[s.key]}`} onClick={() => edit(['home', 'sections', i, 'visible'], !s.visible)}>{s.visible ? '👁' : '—'}</button>
        </li>))}</ul>
    </div>
  );
}

function Design({ draft }: { draft: DraftContent }) {
  const edit = useEditor((s) => s.edit); const t = draft.site.theme; const d = defaultContent.site.theme;
  const rows: [keyof typeof t, string, [string, string, number][]][] = [
    ['primary', 'Brand green (buttons, app bar)', [['#fbf8f0', 'on', 4.5]]], ['accent', 'Accent red (highlights, links)', [['#fbf8f0', 'on', 4.5]]],
    ['cream', 'Page background', [[t.ink, 'text', 4.5]]], ['ink', 'Text', [[t.cream, 'on cream', 4.5]]],
  ];
  return (
    <div className="grid gap-4"><p className="text-ink-soft">Brand colours apply everywhere through design tokens. Contrast is checked against WCAG AA.</p>
      {rows.map(([k, label, checks]) => (
        <div key={k}><label className="mb-1 block text-[13px] font-semibold text-ink-soft" htmlFor={`c-${k}`}>{label}</label>
          <div className="flex items-center gap-2"><input id={`c-${k}`} type="color" value={t[k]} onChange={(e) => edit(['site', 'theme', k], e.target.value, `theme.${k}`)} className="size-11 cursor-pointer rounded-lg border border-line bg-white p-1" aria-label={`${label} colour`} />
            <input className="inp font-mono" aria-label={`${label} hex`} value={t[k]} maxLength={7} onChange={(e) => /^#[0-9a-fA-F]{0,6}$/.test(e.target.value) && e.target.value.length === 7 && edit(['site', 'theme', k], e.target.value, `theme.${k}`)} />
            <button className="btn !min-h-9" onClick={() => edit(['site', 'theme', k], d[k])}>Reset</button></div>
          {checks.map(([other, lbl, min]) => { const r = contrast(t[k], other); return <p key={other} className={`mt-1 text-xs font-semibold ${r >= min ? 'text-primary' : 'text-danger'}`}>{r >= min ? '✓' : '✕'} {r.toFixed(1)}:1 {lbl} (needs {min}:1)</p>; })}</div>
      ))}
    </div>
  );
}

function ProductPanel({ id, fallback }: { id: string; fallback?: Content['products'][number] }) {
  const qc = useQueryClient(); const row = useQuery({ queryKey: ['product', id], queryFn: () => api<ProductRow>(`/v1/admin/products/${id}`) });
  const [form, setForm] = useState<ProductRow | null>(null); useEffect(() => { if (row.data) setForm(row.data); }, [row.data]);
  const save = useAct(async (f: ProductRow) => api<ProductRow>(`/v1/admin/products/${id}`, { method: 'PUT', body: { rev: f.rev, product: Object.fromEntries(Object.entries(f).filter(([k]) => !['rev', 'updatedAt'].includes(k))) } }), [qk.draft, ['product', id], ['products']], () => toast.ok('Product saved to draft'));
  if (row.isPending) return <p className="p-2"><Spinner /> {fallback?.name}</p>; if (!form) return <p role="alert" className="p-2 text-danger">{errText(row.error)}</p>;
  const valid = Product.safeParse(Object.fromEntries(Object.entries(form).filter(([k]) => !['rev', 'updatedAt'].includes(k)))); const iss = valid.success ? {} : Object.fromEntries(valid.error.issues.map((i) => [i.path.join('.'), i.message]));
  return (
    <div className="grid gap-3"><h2 className="text-base">{form.name}</h2>
      <SchemaForm schema={Product} value={form} onChange={(v) => setForm(v as ProductRow)} issues={iss} />
      <button className="btn btn-primary" disabled={!valid.success || save.isPending} onClick={() => save.mutate(form, { onError: (e) => { if (e instanceof ApiError && e.status === 409) qc.invalidateQueries({ queryKey: ['product', id] }); toast.err(errText(e)); } })}>{save.isPending ? 'Saving…' : 'Save product'}</button>
      <p className="text-xs text-ink-soft">Products save immediately into the draft. Nothing is public until you publish.</p></div>
  );
}

function PublishDialog({ open, onClose, nIssues, issues }: { open: boolean; onClose: () => void; nIssues: number; issues: Record<string, string> }) {
  const [key, setKey] = useState(newKey()); const [res, setRes] = useState<{ version: number; reused: boolean } | null>(null); const [err, setErr] = useState<{ message: string; details?: { path: string; message: string }[] } | null>(null);
  useEffect(() => { if (open) { setKey(newKey()); setRes(null); setErr(null); } }, [open]);
  const pub = useAct(() => api<{ version: number; reused: boolean }>('/v1/admin/publish', { method: 'POST', body: { draftVersion: useEditor.getState().version, idempotencyKey: key } }), [qk.status, qk.revisions, qk.draft], setRes);
  return (
    <Sheet open={open} onOpenChange={(o) => !o && onClose()} title="Publish to the live website" side="center">
      {res ? <div className="mt-3"><p role="status" className="font-semibold text-primary">✓ {res.reused ? 'Already published as' : 'Published as'} version {res.version}.</p><p className="mt-1 text-ink-soft">The public site refreshes automatically in a minute or two. Check progress on the Dashboard. You can roll back any time under History.</p><div className="mt-4 text-right"><button className="btn" onClick={onClose}>Close</button></div></div> : (
        <div className="mt-3"><p className="text-ink-soft">This replaces the live site with your current draft in one atomic step. Visitors never see a half-updated site.</p>
          {nIssues > 0 && <ul role="alert" className="mt-3 list-disc rounded-xl bg-danger-soft p-3 pl-6 text-sm">{Object.entries(issues).slice(0, 6).map(([k, v]) => <li key={k}><b>{k}</b>: {v}</li>)}</ul>}
          {err && <div role="alert" className="mt-3 rounded-xl bg-danger-soft p-3 text-sm"><b>{err.message}</b>{err.details?.slice(0, 6).map((d) => <p key={d.path}>{d.path}: {d.message}</p>)}</div>}
          <div className="mt-5 flex justify-end gap-2"><button className="btn" onClick={onClose}>Cancel</button><button className="btn btn-primary" disabled={nIssues > 0 || pub.isPending} onClick={() => pub.mutate(undefined, { onError: (e) => setErr({ message: errText(e), details: e instanceof ApiError ? (e.details as never) : undefined }) })}>{pub.isPending ? 'Publishing…' : 'Publish now'}</button></div></div>)}
    </Sheet>
  );
}
