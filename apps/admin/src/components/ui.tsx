import { Sheet } from '@hifive/ui';
import { useEffect, useId, useState, type ReactNode } from 'react';
import { create } from 'zustand';

interface Toast { id: number; kind: 'ok' | 'err'; text: string; action?: { label: string; run: () => void } }
export const useToasts = create<{ items: Toast[]; push: (t: Omit<Toast, 'id'>) => void; drop: (id: number) => void }>((set) => ({
  items: [], drop: (id) => set((s) => ({ items: s.items.filter((t) => t.id !== id) })),
  push: (t) => { const id = Date.now() + Math.random(); set((s) => ({ items: [...s.items, { ...t, id }] })); setTimeout(() => set((s) => ({ items: s.items.filter((x) => x.id !== id) })), t.action ? 8000 : 4500); },
}));
export const toast = { ok: (text: string, action?: Toast['action']) => useToasts.getState().push({ kind: 'ok', text, action }), err: (text: string) => useToasts.getState().push({ kind: 'err', text }) };
export function Toasts() {
  const { items, drop } = useToasts();
  return (
    <div aria-live="polite" className="pointer-events-none fixed inset-x-3 bottom-[calc(76px+env(safe-area-inset-bottom))] z-[120] grid justify-items-center gap-2 md:bottom-6 md:justify-items-end md:pr-3">
      {items.map((t) => (
        <div key={t.id} role={t.kind === 'err' ? 'alert' : 'status'} className={`pointer-events-auto flex max-w-md items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium text-white shadow-lg ${t.kind === 'err' ? 'bg-danger' : 'bg-ink'}`}>
          <span>{t.text}</span>
          {t.action && <button className="min-h-9 rounded-lg bg-white/15 px-3 font-semibold hover:bg-white/25" onClick={() => { t.action!.run(); drop(t.id); }}>{t.action.label}</button>}
        </div>
      ))}
    </div>
  );
}

export function Field({ label, hint, error, children }: { label: string; hint?: string; error?: string; children: (p: { id: string; 'aria-invalid'?: boolean; 'aria-describedby'?: string }) => ReactNode }) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-[13px] font-semibold text-ink-soft">{label}</label>
      {children({ id, 'aria-invalid': error ? true : undefined, 'aria-describedby': error || hint ? `${id}-d` : undefined })}
      {(error || hint) && <p id={`${id}-d`} className={`mt-1 text-xs ${error ? 'text-danger' : 'text-ink-soft'}`}>{error ?? hint}</p>}
    </div>
  );
}

export function Confirm({ open, title, body, confirmLabel = 'Confirm', danger, onCancel, onConfirm, busy }: { open: boolean; title: string; body: ReactNode; confirmLabel?: string; danger?: boolean; onCancel: () => void; onConfirm: () => void; busy?: boolean }) {
  return (
    <Sheet open={open} onOpenChange={(o) => !o && onCancel()} title={title} side="center">
      <div className="mt-3 text-ink-soft">{body}</div>
      <div className="mt-5 flex justify-end gap-2">
        <button className="btn" onClick={onCancel}>Cancel</button>
        <button className={`btn ${danger ? 'btn-danger' : 'btn-primary'}`} onClick={onConfirm} disabled={busy}>{busy ? 'Working…' : confirmLabel}</button>
      </div>
    </Sheet>
  );
}

export function useDebounced<T>(v: T, ms = 300) { const [d, set] = useState(v); useEffect(() => { const t = setTimeout(() => set(v), ms); return () => clearTimeout(t); }, [v, ms]); return d; }
export const Spinner = () => <span role="status" aria-label="Loading" className="inline-block size-4 animate-spin rounded-full border-2 border-primary border-t-transparent" />;
export const Empty = ({ children }: { children: ReactNode }) => <div className="card grid place-items-center p-10 text-center text-ink-soft">{children}</div>;
export const fmtDate = (s?: string) => { const d = s ? new Date(s) : null; return d && !Number.isNaN(d.getTime()) ? d.toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }) : '—'; };
