import { Content } from '@hifive/contracts';
import { defaultContent } from '@hifive/contracts/defaults';
import { themeVars } from '@hifive/design-tokens';
import { useEffect, useMemo, useState } from 'react';
import Journey from './Journey';
import { ProductCard } from './ProductCard';
import { PreviewCtx } from './preview';
import { Announcement, Cta, Featured, Fruit, Hero, Mosaic, Packages, Seasonal, Social, Stats, Training, VisitText, Why } from './sections';

type Msg =
  | { type: 'content'; content: unknown; page: 'home' | 'shop'; selected?: string | null }
  | { type: 'select'; path: string | null };

/**
 * Isolated preview frame. Renders the SAME section components as the public site from draft content
 * delivered over postMessage. Accepts messages only from the configured admin origin AND window.parent;
 * the frame itself carries no data and no credentials.
 */
export default function PreviewApp({ adminOrigin }: { adminOrigin: string }) {
  const [content, setContent] = useState(defaultContent);
  const [page, setPage] = useState<'home' | 'shop'>('home');
  const [invalid, setInvalid] = useState<string | null>(null);

  useEffect(() => {
    const root = document.documentElement; root.classList.add('js', 'is-editing');
    const post = (m: object) => window.parent.postMessage(m, adminOrigin);
    const mark = (p: string | null) => { document.querySelectorAll('.is-selected').forEach((n) => n.classList.remove('is-selected')); if (p) document.querySelector(`[data-edit="${CSS.escape(p)}"]`)?.classList.add('is-selected'); };

    const onMsg = (e: MessageEvent<Msg>) => {
      if (e.origin !== adminOrigin || e.source !== window.parent) return;
      const m = e.data;
      if (m.type === 'content') {
        const r = Content.safeParse(m.content);
        if (r.success) { setContent(r.data); setInvalid(null); } else setInvalid(r.error.issues[0]?.message ?? 'Invalid content');
        setPage(m.page === 'shop' ? 'shop' : 'home');
        requestAnimationFrame(() => mark(m.selected ?? null));
      } else if (m.type === 'select') mark(m.path);
    };
    const onClick = (e: MouseEvent) => {
      const a = (e.target as Element).closest('a'); if (a) e.preventDefault();
      const el = (e.target as Element).closest<HTMLElement>('[data-edit]'); if (!el) return;
      if (el.isContentEditable) return;
      e.preventDefault(); e.stopPropagation(); mark(el.dataset.edit!);
      post({ type: 'select', path: el.dataset.edit, kind: el.dataset.kind });
    };
    const onDbl = (e: MouseEvent) => {
      const el = (e.target as Element).closest<HTMLElement>('[data-edit][data-kind="text"]') ?? (e.target as Element).closest<HTMLElement>('[data-edit]:not([data-kind])');
      if (!el) return;
      const before = el.textContent ?? '';
      el.contentEditable = 'plaintext-only'; el.focus();
      const done = (commit: boolean) => { el.contentEditable = 'false'; el.removeEventListener('blur', onBlur); el.removeEventListener('keydown', onKey); const v = (el.textContent ?? '').trim(); if (commit && v !== before) post({ type: 'text-edit', path: el.dataset.edit, value: v }); else el.textContent = before; };
      const onBlur = () => done(true);
      const onKey = (k: KeyboardEvent) => { if (k.key === 'Enter') { k.preventDefault(); el.blur(); } if (k.key === 'Escape') { k.preventDefault(); el.removeEventListener('blur', onBlur); done(false); } };
      el.addEventListener('blur', onBlur); el.addEventListener('keydown', onKey);
    };
    addEventListener('message', onMsg); document.addEventListener('click', onClick, true); document.addEventListener('dblclick', onDbl);
    post({ type: 'ready' });
    return () => { removeEventListener('message', onMsg); document.removeEventListener('click', onClick, true); document.removeEventListener('dblclick', onDbl); };
  }, [adminOrigin]);

  useEffect(() => { Object.entries(themeVars(content.site.theme)).forEach(([k, v]) => document.documentElement.style.setProperty(k, v)); }, [content.site.theme]);
  useEffect(() => { document.querySelectorAll('[data-reveal]').forEach((n) => n.classList.add('is-in')); });

  const sections = useMemo(() => content.home.sections.filter((s) => s.visible).map((s) => s.key), [content]);
  const map = { hero: Hero, stats: Stats, featured: Featured, why: Why, seasonal: Seasonal, fruit: Fruit, mosaic: Mosaic, packages: Packages, training: Training, social: Social, cta: Cta } as const;
  return (
    <PreviewCtx.Provider value>
      {invalid && <div role="alert" className="sticky top-0 z-50 bg-accent px-4 py-2 text-center text-sm font-semibold text-paper">Draft has a validation problem: {invalid}</div>}
      <Announcement c={content} />
      {page === 'home' ? sections.map((k) => {
        if (k === 'journey') return <Journey key={k} c={content} />;
        if (k === 'visit') return <section key={k} className="section" data-edit="home.sections.visit" data-kind="section"><div className="wrap"><VisitText c={content} /></div></section>;
        const C = map[k]; return <C key={k} c={content} />;
      }) : (
        <section className="wrap py-10"><h1 className="h2">Shop</h1>
          <div className="mt-8 grid grid-cols-2 gap-x-4 gap-y-8 md:grid-cols-4 md:gap-x-6">{content.products.filter((p) => p.status !== 'archived').sort((a, b) => a.order - b.order).map((p, i) => <ProductCard key={p.id} p={p} site={content.site} index={i} reveal={false} />)}</div></section>
      )}
    </PreviewCtx.Provider>
  );
}
