import { defaultContent } from '@hifive/contracts/defaults';
import { Sheet } from '@hifive/ui';
import { useRef, useState } from 'react';
import { useMedia } from '../lib/queries';
import { uploadPhoto } from '../lib/upload';
import { collectImages, thumb } from '../lib/images';
import { toast, useDebounced } from './ui';
import { useQueryClient } from '@tanstack/react-query';

export interface Picked { id: string; width: number; height: number; alt: string }

export function MediaPicker({ open, onClose, onPick }: { open: boolean; onClose: () => void; onPick: (m: Picked) => void }) {
  const [q, setQ] = useState(''); const dq = useDebounced(q); const media = useMedia(dq); const [busy, setBusy] = useState<number | null>(null);
  const input = useRef<HTMLInputElement>(null); const qc = useQueryClient();
  const items = media.data?.pages.flatMap((p) => p.items) ?? []; const builtin = collectImages(defaultContent);
  return (
    <Sheet open={open} onOpenChange={(o) => !o && onClose()} title="Choose a photo" side="center">
      <div className="mt-3 flex gap-2">
        <input className="inp" placeholder="Search photos…" aria-label="Search photos" value={q} onChange={(e) => setQ(e.target.value)} />
        <button className="btn btn-primary shrink-0" onClick={() => input.current?.click()} disabled={busy !== null}>{busy !== null ? `${busy}%` : 'Upload'}</button>
        <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={async (e) => { const f = e.target.files?.[0]; if (!f) return; try { setBusy(0); const m = await uploadPhoto(f, setBusy); qc.invalidateQueries({ queryKey: ['media'] }); toast.ok('Uploaded. Variants are being generated.'); onPick({ id: m.id, width: m.width ?? 1600, height: m.height ?? 1000, alt: m.alt }); } catch (err) { toast.err(err instanceof Error ? err.message : 'Upload failed'); } finally { setBusy(null); e.target.value = ''; } }} />
      </div>
      <h3 className="mt-4 text-sm text-ink-soft">Your library</h3>
      <ul className="mt-2 grid grid-cols-3 gap-2 sm:grid-cols-4" role="list">
        {items.filter((m) => m.status === 'ready').map((m) => <Thumb key={m.id} id={m.id} width={m.width!} alt={m.alt || m.filename} onClick={() => onPick({ id: m.id, width: m.width!, height: m.height!, alt: m.alt })} />)}
        {!items.length && <li className="col-span-full text-sm text-ink-soft">No uploads yet.</li>}
      </ul>
      <h3 className="mt-4 text-sm text-ink-soft">Built-in artwork</h3>
      <ul className="mt-2 grid grid-cols-3 gap-2 sm:grid-cols-4" role="list">{builtin.map((m) => <Thumb key={m.id} id={m.id} width={m.width} alt={m.alt} onClick={() => onPick(m)} />)}</ul>
    </Sheet>
  );
}
const Thumb = ({ id, width, alt, onClick }: { id: string; width: number; alt: string; onClick: () => void }) => (
  <li><button type="button" onClick={onClick} className="group block w-full overflow-hidden rounded-lg border border-line bg-primary-soft focus-visible:outline-2" aria-label={`Use ${alt}`}><img src={thumb(id, width)} alt="" loading="lazy" className="aspect-square w-full object-cover transition-transform group-hover:scale-105" /></button></li>
);
