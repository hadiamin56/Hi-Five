import type { Content } from '@hifive/contracts';
import { whatsappUrl } from '@hifive/contracts';
import { Sheet } from '@hifive/ui';
import { useStore } from '@nanostores/react';
import { useEffect, useRef, useState } from 'react';
import { $moreOpen, $searchOpen } from '../lib/stores';
import { mapsDirections, telHref } from '../lib/util';
import { WhatsAppIcon } from './ProductCard';

const I = (d: string) => <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={d} /></svg>;
const ICONS = {
  home: I('M3 11.5 12 4l9 7.5M5.5 10v10h13V10'), shop: I('M5 8h14l-1 12H6L5 8Zm4 0a3 3 0 0 1 6 0'),
  cat: I('M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z'), more: I('M5 12h.01M12 12h.01M19 12h.01'),
};

/** Native-app-style bottom nav + "More" sheet + WhatsApp FAB. Persisted across view transitions. */
const norm = (p: string) => p.replace(/\.html$/, '').replace(/(.)\/$/, '$1') || '/';
export default function MobileShell({ site, initialPath }: { site: Content['site']; initialPath: string }) {
  const [path, setPath] = useState(norm(initialPath)); const more = useStore($moreOpen);
  const [typing, setTyping] = useState(false);
  const moreBtn = useRef<HTMLButtonElement>(null);
  const [scrolledDown, setScrolledDown] = useState(false);

  useEffect(() => {
    const sync = () => setPath(norm(location.pathname));
    sync(); document.addEventListener('astro:page-load', sync); document.addEventListener('astro:after-swap', () => $moreOpen.set(false));
    const fin = (e: FocusEvent) => setTyping(/^(INPUT|TEXTAREA|SELECT)$/.test((e.target as HTMLElement)?.tagName ?? ''));
    const fout = () => setTyping(false);
    addEventListener('focusin', fin); addEventListener('focusout', fout);
    let y = scrollY; let idle = 0;
    const onScroll = () => { const d = scrollY - y; if (Math.abs(d) > 8) { setScrolledDown(d > 0 && scrollY > 120); y = scrollY; } window.clearTimeout(idle); idle = window.setTimeout(() => setScrolledDown(false), 900); };
    addEventListener('scroll', onScroll, { passive: true });
    return () => { removeEventListener('scroll', onScroll); document.removeEventListener('astro:page-load', sync); removeEventListener('focusin', fin); removeEventListener('focusout', fout); };
  }, []);

  const is = (p: string) => (p === '/' ? path === '/' : path === p || path.startsWith(p + '/'));
  const tabs = [
    { k: 'home', label: 'Home', href: '/', on: path === '/' }, { k: 'shop', label: 'Shop', href: '/shop', on: is('/shop') || is('/product') },
    { k: 'cat', label: 'Category', href: '/category', on: is('/category') },
  ] as const;
  const moreOn = ['/services', '/calculator', '/about', '/gallery', '/faq', '/contact', '/privacy'].some(is);
  const hideFab = typing || path === '/contact' || more;

  const link = 'flex min-h-12 items-center gap-3 rounded-2xl px-3 text-[17px] font-medium hover:bg-primary/8 active:bg-primary/12';
  return (
    <>
      <nav aria-label="Primary" className="fixed inset-x-0 bottom-0 z-[60] border-t border-line bg-paper/98 pb-[var(--safe-b)] md:hidden">
        <ul className="mx-auto grid h-[var(--nav-h)] max-w-xl grid-cols-4" role="list">
          {tabs.map((t) => (
            <li key={t.k}><a href={t.href} aria-current={t.on ? 'page' : undefined} className={`relative flex h-full min-h-11 flex-col items-center justify-center gap-0.5 text-[11.5px] font-semibold transition-colors active:bg-primary/8 ${t.on ? 'text-primary' : 'text-ink-soft'}`}>
              <span className={`grid h-8 w-14 place-items-center rounded-full transition-colors duration-[var(--duration-base)] ${t.on ? 'bg-primary-soft' : ''}`}>{ICONS[t.k]}</span>{t.label}
            </a></li>
          ))}
          <li><button ref={moreBtn} type="button" onClick={() => $moreOpen.set(true)} aria-haspopup="dialog" aria-expanded={more} className={`flex h-full w-full min-h-11 flex-col items-center justify-center gap-0.5 text-[11.5px] font-semibold active:bg-primary/8 ${moreOn ? 'text-primary' : 'text-ink-soft'}`}>
            <span className={`grid h-8 w-14 place-items-center rounded-full ${moreOn ? 'bg-primary-soft' : ''}`}>{ICONS.more}</span>More
          </button></li>
        </ul>
      </nav>

      {!hideFab && (
        <a href={whatsappUrl(site, `Hello ${site.shortName}, I have a question.`)} target="_blank" rel="noopener" aria-label="Chat on WhatsApp" data-track="whatsapp_fab"
          className={`fixed right-4 z-[55] grid size-14 place-items-center rounded-full bg-[#1FA855] text-white shadow-[0_8px_20px_-8px_rgb(0_0_0/.45)] transition-[transform,opacity] duration-[var(--duration-base)] active:scale-95 bottom-[calc(var(--nav-h)+var(--safe-b)+16px)] md:bottom-6 md:right-6 ${scrolledDown ? 'pointer-events-none translate-y-24 opacity-0 md:pointer-events-auto md:translate-y-0 md:opacity-100' : ''}`}>
          <WhatsAppIcon size={28} />
        </a>
      )}

      <Sheet open={more} onOpenChange={$moreOpen.set} title="More" returnFocusTo={moreBtn}>
        <ul className="mt-3 grid gap-0.5" role="list">
          {[['/services', 'Services'], ['/calculator', 'Plant calculator'], ['/about', 'Our story'], ['/gallery', 'Gallery'], ['/faq', 'FAQ'], ['/contact', 'Contact & enquiry'], ['/privacy', 'Privacy']].map(([h, l]) => (
            <li key={h}><a href={h} className={link} onClick={() => $moreOpen.set(false)}>{l}</a></li>
          ))}
          <li><button type="button" className={`${link} w-full text-left`} onClick={() => { $moreOpen.set(false); $searchOpen.set(true); }}>Search products</button></li>
        </ul>
        <div className="mt-4 grid grid-cols-2 gap-2 border-t border-line pt-4">
          <a href={telHref(site.phones[0]!)} className="inline-flex min-h-12 items-center justify-center rounded-full bg-primary font-semibold text-paper">Call us</a>
          <a href={mapsDirections(site)} target="_blank" rel="noopener" className="inline-flex min-h-12 items-center justify-center rounded-full border-[1.5px] border-primary/70 font-semibold text-primary">Directions</a>
        </div>
        <div className="mt-3 flex gap-4 text-sm font-semibold text-primary">
          {site.social.facebook && <a className="inline-flex min-h-11 items-center" href={site.social.facebook} target="_blank" rel="noopener">Facebook</a>}
          {site.social.youtube && <a className="inline-flex min-h-11 items-center" href={site.social.youtube} target="_blank" rel="noopener">YouTube</a>}
        </div>
      </Sheet>
    </>
  );
}
