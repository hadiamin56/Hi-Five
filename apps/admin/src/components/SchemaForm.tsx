import type { ZodTypeAny } from 'zod';
import { useState } from 'react';
import { MediaPicker } from './MediaPicker';
import { thumb } from '../lib/images';
import { Field } from './ui';
import { discriminator, elementOf, emptyFor, enumValues, isImageRef, isOptional, kind, literalOf, maxLen, shapeOf, unionOptions } from '../lib/schema';

type Issues = Record<string, string>;
interface P { schema: ZodTypeAny; value: unknown; onChange: (v: unknown) => void; label: string; path: string; issues: Issues; depth?: number }
const human = (k: string) => k.replace(/([A-Z])/g, ' $1').replace(/^./, (c) => c.toUpperCase()).replace(/Inr$/, 'INR').replace(/ Id$/, ' ID');
const READONLY = new Set(['id', 'order', 'width', 'height']);

/**
 * Forms are generated from the SAME zod schemas the API validates with, so a field can never exist
 * in the UI that the server would reject, and vice versa.
 */
export function SchemaForm({ schema, value, onChange, issues = {}, label = '' }: { schema: ZodTypeAny; value: unknown; onChange: (v: unknown) => void; issues?: Issues; label?: string }) {
  return <Node schema={schema} value={value} onChange={onChange} label={label} path="" issues={issues} />;
}

function Node({ schema, value, onChange, label, path, issues, depth = 0 }: P) {
  const t = kind(schema); const err = issues[path]; const leaf = path.split('.').at(-1) ?? '';
  if (isImageRef(schema)) return <ImageField label={label} value={value as ImageVal} onChange={onChange} issues={issues} path={path} />;
  if (t === 'ZodString') {
    const m = maxLen(schema) ?? 0; const ro = READONLY.has(leaf);
    return <Field label={label} error={err} hint={m ? `${String(value ?? '').length}/${m}` : undefined}>{(a) => m > 140 && !ro
      ? <textarea {...a} className="inp" rows={4} maxLength={m} value={String(value ?? '')} onChange={(e) => onChange(e.target.value)} />
      : <input {...a} className="inp" maxLength={m || undefined} readOnly={ro} value={String(value ?? '')} onChange={(e) => onChange(e.target.value || (isOptional(schema) ? undefined : ''))} />}</Field>;
  }
  if (t === 'ZodNumber') return <Field label={label} error={err}>{(a) => <input {...a} type="number" className="inp" readOnly={READONLY.has(leaf)} value={Number(value ?? 0)} onChange={(e) => onChange(Number(e.target.value))} />}</Field>;
  if (t === 'ZodBoolean') return <label className="flex min-h-10 items-center gap-3 font-semibold"><input type="checkbox" className="size-5 accent-[var(--color-primary)]" checked={!!value} onChange={(e) => onChange(e.target.checked)} />{label}</label>;
  if (t === 'ZodEnum') return <Field label={label} error={err}>{(a) => <select {...a} className="inp" value={String(value ?? '')} onChange={(e) => onChange(e.target.value)}>{enumValues(schema).map((v) => <option key={v}>{v}</option>)}</select>}</Field>;
  if (t === 'ZodDiscriminatedUnion') {
    const d = discriminator(schema); const opts = unionOptions(schema); const cur = (value as Record<string, string> | undefined)?.[d];
    const active = opts.find((o) => literalOf(shapeOf(o)[d]!) === cur) ?? opts[0]!;
    return (
      <fieldset className="grid gap-3 rounded-xl border border-line p-3"><legend className="px-1 text-[13px] font-semibold text-ink-soft">{label}</legend>
        <Field label={human(d)}>{(a) => <select {...a} className="inp" value={cur} onChange={(e) => onChange(e.target.value === 'fixed' ? { [d]: 'fixed', amountInr: 100, unit: 'plant' } : { [d]: e.target.value })}>{opts.map((o) => <option key={literalOf(shapeOf(o)[d]!)} value={literalOf(shapeOf(o)[d]!)}>{literalOf(shapeOf(o)[d]!) === 'ask' ? 'Ask on WhatsApp' : 'Fixed price'}</option>)}</select>}</Field>
        {Object.entries(shapeOf(active)).filter(([k]) => k !== d).map(([k, s]) => <Node key={k} schema={s} value={(value as Record<string, unknown>)?.[k]} onChange={(v) => onChange({ ...(value as object), [k]: v })} label={human(k)} path={`${path}.${k}`} issues={issues} depth={depth + 1} />)}
      </fieldset>
    );
  }
  if (t === 'ZodObject') {
    const entries = Object.entries(shapeOf(schema)); const v = (value ?? {}) as Record<string, unknown>;
    const body = entries.map(([k, s]) => <Node key={k} schema={s} value={v[k]} onChange={(nv) => onChange({ ...v, [k]: nv })} label={human(k)} path={path ? `${path}.${k}` : k} issues={issues} depth={depth + 1} />);
    return depth === 0 ? <div className="grid gap-4">{body}</div> : <fieldset className="grid gap-3 rounded-xl border border-line p-3"><legend className="px-1 text-[13px] font-semibold text-ink-soft">{label}</legend>{body}</fieldset>;
  }
  if (t === 'ZodArray') return <ArrayField {...{ schema, value, onChange, label, path, issues, depth }} />;
  return null;
}

function ArrayField({ schema, value, onChange, label, path, issues, depth }: P) {
  const el = elementOf(schema); const items = (Array.isArray(value) ? value : []) as unknown[]; const prim = kind(el) === 'ZodString';
  const [open, setOpen] = useState<number | null>(prim ? null : 0);
  const move = (i: number, d: number) => { const n = [...items]; const j = i + d; if (j < 0 || j >= n.length) return; [n[i], n[j]] = [n[j], n[i]]; onChange(n); };
  const title = (it: unknown, i: number) => { const o = it as Record<string, unknown>; return String((o && typeof o === 'object' ? (o.title ?? o.name ?? o.label ?? o.q ?? o.key ?? o.value) : it) || `Item ${i + 1}`).slice(0, 48); };
  return (
    <fieldset className="grid gap-2 rounded-xl border border-line p-3"><legend className="px-1 text-[13px] font-semibold text-ink-soft">{label} ({items.length})</legend>
      {items.map((it, i) => (
        <div key={i} className="rounded-lg border border-line bg-[#fbf9f2]">
          <div className="flex items-center gap-1 p-1">
            {!prim ? <button type="button" className="min-h-9 flex-1 truncate px-2 text-left font-semibold" aria-expanded={open === i} onClick={() => setOpen(open === i ? null : i)}>{title(it, i)}</button> : <div className="flex-1 px-1"><input className="inp" aria-label={`${label} ${i + 1}`} value={String(it)} maxLength={maxLen(el)} onChange={(e) => onChange(items.map((x, k) => (k === i ? e.target.value : x)))} /></div>}
            <button type="button" className="btn size-9 !min-h-9 !p-0" aria-label="Move up" disabled={i === 0} onClick={() => move(i, -1)}>↑</button>
            <button type="button" className="btn size-9 !min-h-9 !p-0" aria-label="Move down" disabled={i === items.length - 1} onClick={() => move(i, 1)}>↓</button>
            <button type="button" className="btn btn-danger size-9 !min-h-9 !p-0" aria-label="Remove" onClick={() => onChange(items.filter((_, k) => k !== i))}>✕</button>
          </div>
          {!prim && open === i && <div className="p-3 pt-1"><Node schema={el} value={it} onChange={(v) => onChange(items.map((x, k) => (k === i ? v : x)))} label="" path={`${path}.${i}`} issues={issues} depth={depth! + 2} /></div>}
        </div>
      ))}
      <button type="button" className="btn justify-self-start" onClick={() => { onChange([...items, emptyFor(el)]); if (!prim) setOpen(items.length); }}>+ Add</button>
    </fieldset>
  );
}

interface ImageVal { id: string; alt: string; caption?: string; width: number; height: number }
function ImageField({ label, value, onChange, issues, path }: { label: string; value: ImageVal; onChange: (v: unknown) => void; issues: Issues; path: string }) {
  const [pick, setPick] = useState(false);
  return (
    <fieldset className="grid gap-3 rounded-xl border border-line p-3"><legend className="px-1 text-[13px] font-semibold text-ink-soft">{label || 'Image'}</legend>
      <div className="flex items-start gap-3">
        <img src={thumb(value.id, value.width)} alt="" width={96} height={Math.round((96 * value.height) / value.width)} className="rounded-lg bg-primary-soft object-cover" onError={(e) => { (e.currentTarget as HTMLImageElement).style.visibility = 'hidden'; }} />
        <div className="grid flex-1 gap-2"><p className="break-all text-xs text-ink-soft">{value.id} · {value.width}×{value.height}</p><button type="button" className="btn justify-self-start" onClick={() => setPick(true)}>Change photo</button></div>
      </div>
      <Field label="Alt text (describe the photo)" error={issues[`${path}.alt`]}>{(a) => <input {...a} className="inp" maxLength={240} value={value.alt} onChange={(e) => onChange({ ...value, alt: e.target.value })} />}</Field>
      <Field label="Caption chip (optional)">{(a) => <input {...a} className="inp" maxLength={120} value={value.caption ?? ''} onChange={(e) => onChange({ ...value, caption: e.target.value || undefined })} />}</Field>
      <MediaPicker open={pick} onClose={() => setPick(false)} onPick={(m) => { onChange({ ...value, id: m.id, width: m.width, height: m.height, alt: value.alt || m.alt }); setPick(false); }} />
    </fieldset>
  );
}
