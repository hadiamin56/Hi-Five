import type { Content } from '@hifive/contracts';
import { Dialog } from '@hifive/ui';
import useEmblaCarousel from 'embla-carousel-react';
import { useRef, useState } from 'react';
import { Picture } from './Picture';

type Item = Content['gallery'][number];

function Lightbox({ items, start }: { items: Item[]; start: number }) {
  const [ref, embla] = useEmblaCarousel({ loop: true, startIndex: start });
  const [i, setI] = useState(start);
  const bound = useRef(false);
  if (embla && !bound.current) { bound.current = true; embla.on('select', () => setI(embla.selectedScrollSnap())); }
  return (
    <Dialog.Content aria-describedby={undefined} className="fixed inset-0 z-[91] flex flex-col outline-none"
      onKeyDown={(e) => { if (e.key === 'ArrowRight') embla?.scrollNext(); if (e.key === 'ArrowLeft') embla?.scrollPrev(); }}>
      <Dialog.Title className="sr-only">Photo gallery</Dialog.Title>
      <div className="flex items-center justify-between p-3 pt-[max(12px,var(--safe-t))] text-paper">
        <span className="text-sm" aria-live="polite">Photo {i + 1} of {items.length} · use ← → to browse</span>
        <Dialog.Close className="grid size-11 place-items-center rounded-full hover:bg-paper/15" aria-label="Close gallery">✕</Dialog.Close>
      </div>
      <div className="min-h-0 flex-1 overflow-hidden" ref={ref}>
        <div className="flex h-full touch-pan-y">
          {items.map((g, n) => (
            <figure key={g.image.id} className="m-0 flex h-full min-w-0 flex-[0_0_100%] flex-col items-center justify-center gap-3 px-3 md:px-16" aria-roledescription="slide" aria-label={`${n + 1} of ${items.length}`}>
              <div className="photo max-h-[75dvh] max-w-full"><Picture image={g.image} sizes="100vw" className="max-h-[75dvh] w-auto max-w-full object-contain" /></div>
              <figcaption className="text-center text-sm text-paper/85">{g.image.alt}</figcaption>
            </figure>
          ))}
        </div>
      </div>
      <div className="flex justify-center gap-3 p-4 pb-[max(16px,var(--safe-b))]">
        <button type="button" onClick={() => embla?.scrollPrev()} className="grid size-12 place-items-center rounded-full border border-paper/40 text-paper hover:bg-paper/15" aria-label="Previous photo">←</button>
        <button type="button" onClick={() => embla?.scrollNext()} className="grid size-12 place-items-center rounded-full border border-paper/40 text-paper hover:bg-paper/15" aria-label="Next photo">→</button>
      </div>
    </Dialog.Content>
  );
}

const LABEL: Record<string, string> = { all: 'All', orchard: 'Orchards', nursery: 'Nursery', fruit: 'Fruit', training: 'Training', equipment: 'Equipment' };

export default function Gallery({ all }: { all: Item[] }) {
  const [open, setOpen] = useState<number | null>(null);
  const [tag, setTag] = useState('all');
  const tags = ['all', ...new Set(all.map((g) => g.tag))];
  const items = tag === 'all' ? all : all.filter((g) => g.tag === tag);
  return (
    <>
      <div className="mb-6 flex flex-wrap gap-2" role="group" aria-label="Filter photos">
        {tags.map((t) => <button key={t} type="button" aria-pressed={tag === t} onClick={() => setTag(t)} className={`inline-flex min-h-11 items-center rounded-full border-[1.5px] px-4 text-sm font-semibold transition-colors ${tag === t ? 'border-primary bg-primary text-paper' : 'border-line text-ink-soft hover:border-primary hover:text-primary'}`}>{LABEL[t] ?? t}</button>)}
      </div>
      <p className="sr-only" role="status">{items.length} photos</p>
      <ul className="columns-2 gap-3 md:columns-3 md:gap-5 [&>li]:mb-3 md:[&>li]:mb-5" role="list">
        {items.map((g, i) => (
          <li key={g.image.id} className="break-inside-avoid">
            <button type="button" onClick={() => setOpen(i)} aria-label={`Open photo: ${g.image.alt}`} className="photo group block w-full min-h-11 text-left">
              <Picture image={g.image} sizes="(max-width: 860px) 50vw, 33vw" className="transition-transform duration-[var(--duration-slow)] ease-[var(--ease-out-soft)] group-hover:scale-[1.03]" />
            </button>
          </li>
        ))}
      </ul>
      <Dialog.Root open={open !== null} onOpenChange={(o) => !o && setOpen(null)}>
        <Dialog.Portal>
          <Dialog.Overlay className="sheet-overlay fixed inset-0 z-[90] bg-ink/90" />
          {open !== null && <Lightbox items={items} start={open} />}
        </Dialog.Portal>
      </Dialog.Root>
    </>
  );
}
