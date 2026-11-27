import type { Content } from '@hifive/contracts';
import { useStore } from '@nanostores/react';
import { useEffect, useMemo, useState } from 'react';
import { searchProducts } from '../lib/search-client';
import { $shop } from '../lib/stores';
import { ProductCard } from './ProductCard';

export default function ShopBrowser({ content, indexUrl, initialCategory = 'all' }: { content: Content; indexUrl: string; initialCategory?: string }) {
  const { category, query } = useStore($shop);
  const [hits, setHits] = useState<string[] | null>(null);
  useEffect(() => {
    const p = new URLSearchParams(location.search).get('category');
    $shop.setKey('category', p && content.categories.some((c) => c.id === p) ? p : initialCategory);
  }, [content.categories, initialCategory]);
  useEffect(() => {
    if (query.trim().length < 2) { setHits(null); return; }
    let live = true; searchProducts(indexUrl, query.trim(), category).then((ids) => live && setHits(ids));
    return () => { live = false; };
  }, [query, category, indexUrl]);

  const list = useMemo(() => {
    const base = content.products.filter((p) => category === 'all' || p.categoryId === category);
    if (!hits) return base;
    const rank = new Map(hits.map((id, i) => [id, i]));
    return base.filter((p) => rank.has(p.id)).sort((a, b) => rank.get(a.id)! - rank.get(b.id)!);
  }, [content.products, category, hits]);

  const pick = (id: string) => { $shop.setKey('category', id); const u = new URL(location.href); id === 'all' ? u.searchParams.delete('category') : u.searchParams.set('category', id); history.replaceState(null, '', u); };
  const chip = (on: boolean) => `inline-flex min-h-11 items-center whitespace-nowrap rounded-full border-[1.5px] px-4 text-sm font-semibold transition-colors ${on ? 'border-primary bg-primary text-paper' : 'border-line text-ink-soft hover:border-primary hover:text-primary'}`;
  return (
    <div>
      <div className="sticky top-[var(--appbar-h)] z-30 -mx-[var(--space-gutter)] bg-cream/95 px-[var(--space-gutter)] pb-3 pt-2 md:top-[72px]">
        <label className="block"><span className="sr-only">Search products</span>
          <input type="search" value={query} onChange={(e) => $shop.setKey('query', e.target.value)} placeholder="Search plants, poles, drip…" className="min-h-12 w-full rounded-full border-[1.5px] border-line bg-paper px-5 focus:border-primary focus:outline-none" enterKeyHint="search" autoComplete="off" />
        </label>
        <div className="no-scrollbar mt-3 flex gap-2 overflow-x-auto" role="group" aria-label="Filter by category">
          <button type="button" className={chip(category === 'all')} aria-pressed={category === 'all'} onClick={() => pick('all')}>All</button>
          {content.categories.map((c) => <button key={c.id} type="button" className={chip(category === c.id)} aria-pressed={category === c.id} onClick={() => pick(c.id)}>{c.name}</button>)}
        </div>
      </div>
      <p role="status" aria-live="polite" className="mt-4 text-sm text-ink-soft">{list.length} item{list.length === 1 ? '' : 's'}</p>
      {list.length ? (
        <div className="mt-4 grid grid-cols-2 gap-x-4 gap-y-8 md:grid-cols-3 md:gap-x-6 lg:grid-cols-4">
          {list.map((p, i) => <ProductCard key={p.id} p={p} site={content.site} index={i} reveal={false} sizes="(max-width: 860px) 50vw, (max-width: 1280px) 33vw, 25vw" />)}
        </div>
      ) : (
        <div className="card mt-6 p-8 text-center"><p className="font-display text-2xl">Nothing matches yet</p><p className="mt-2 text-ink-soft">Not listed? Ask us on WhatsApp, the nursery stocks more than the site shows.</p></div>
      )}
    </div>
  );
}
