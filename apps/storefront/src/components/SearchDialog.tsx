import type { Content } from '@hifive/contracts';
import { priceLabel } from '@hifive/contracts';
import { Sheet } from '@hifive/ui';
import { useStore } from '@nanostores/react';
import { useEffect, useRef, useState } from 'react';
import { searchProducts } from '../lib/search-client';
import { $searchOpen } from '../lib/stores';

export default function SearchDialog({ products, site, indexUrl }: { products: Pick<Content['products'][number], 'id' | 'name' | 'summary' | 'pricing'>[]; site: Content['site']; indexUrl: string }) {
  const open = useStore($searchOpen);
  const [q, setQ] = useState(''); const [ids, setIds] = useState<string[]>([]); const [busy, setBusy] = useState(false);
  const t = useRef<number>(0);
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === '/' && !/INPUT|TEXTAREA/.test((e.target as HTMLElement).tagName)) { e.preventDefault(); $searchOpen.set(true); } };
    addEventListener('keydown', k); return () => removeEventListener('keydown', k);
  }, []);
  useEffect(() => {
    window.clearTimeout(t.current);
    if (q.trim().length < 2) { setIds([]); return; }
    setBusy(true);
    t.current = window.setTimeout(async () => { setIds(await searchProducts(indexUrl, q.trim())); setBusy(false); }, 120);
  }, [q, indexUrl]);
  const byId = new Map(products.map((p) => [p.id, p]));
  return (
    <Sheet open={open} onOpenChange={$searchOpen.set} title="Search" side="center">
      <label className="mt-4 block"><span className="sr-only">Search plants and services</span>
        <input autoFocus type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Try “gala”, “trellis”, “walnut”…" className="min-h-12 w-full rounded-full border-[1.5px] border-line bg-cream px-5 text-base focus:border-primary focus:outline-none" autoComplete="off" enterKeyHint="search" />
      </label>
      <div role="status" aria-live="polite" className="mt-3 min-h-6 text-sm text-ink-soft">{q.trim().length < 2 ? 'Type at least 2 letters.' : busy ? 'Searching…' : `${ids.length} result${ids.length === 1 ? '' : 's'}`}</div>
      <ul className="mt-1 grid gap-1" role="list">
        {ids.map((id) => { const p = byId.get(id); return p ? (
          <li key={id}><a href={`/product/${id}`} className="flex min-h-14 flex-col justify-center rounded-2xl px-3 hover:bg-primary/8">
            <span className="font-semibold">{p.name}</span><span className="text-sm text-ink-soft">{priceLabel(site, p)} · {p.summary}</span></a></li>) : null; })}
      </ul>
    </Sheet>
  );
}
