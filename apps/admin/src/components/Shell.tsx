import { useQueryClient } from '@tanstack/react-query';
import { Sheet } from '@hifive/ui';
import { useEffect, useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { signOut, type Me } from '../lib/auth';
import { useDraftSync } from '../lib/draftSync';
import { Toasts } from './ui';
import { Mark } from './Mark';

const NAV = [['/', 'Dashboard', '▦'], ['/editor', 'Visual editor', '✎'], ['/products', 'Products', '❖'], ['/enquiries', 'Enquiries', '✉'], ['/media', 'Photos', '▣'], ['/content', 'Content', '☰'], ['/history', 'History', '⟲'], ['/settings', 'Settings', '⚙']] as const;
const MOBILE = NAV.slice(0, 4);

export function Shell({ me }: { me: Me }) {
  const qc = useQueryClient(); const nav = useNavigate(); const [more, setMore] = useState(false);
  useDraftSync(qc);
  useEffect(() => { const h = () => { qc.clear(); nav('/login', { replace: true }); }; addEventListener('hf:unauthorized', h); return () => removeEventListener('hf:unauthorized', h); }, [qc, nav]);
  const out = async () => { await signOut().catch(() => {}); qc.clear(); nav('/login', { replace: true }); };
  const link = ({ isActive }: { isActive: boolean }) => `flex min-h-11 items-center gap-3 rounded-xl px-3 font-semibold ${isActive ? 'bg-primary text-white' : 'text-ink-soft hover:bg-primary/8'}`;
  return (
    <div className="min-h-dvh md:grid md:grid-cols-[232px_1fr]">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-2 focus:top-2 focus:z-[200] focus:rounded-lg focus:bg-white focus:px-3 focus:py-2">Skip to content</a>
      <aside className="sticky top-0 hidden h-dvh flex-col border-r border-line bg-white p-3 md:flex">
        <div className="flex items-center gap-2 px-2 py-3"><Mark /><span className="font-bold">Hi-Five Admin</span></div>
        <nav aria-label="Admin" className="mt-2 grid gap-1">{NAV.map(([to, l, i]) => <NavLink key={to} to={to} end={to === '/'} className={link}><span aria-hidden className="w-5 text-center">{i}</span>{l}</NavLink>)}</nav>
        <div className="mt-auto border-t border-line p-2 text-[13px]"><p className="truncate font-semibold">{me.email}</p><p className="chip mt-1">{me.role}</p><button className="btn mt-3 w-full" onClick={out}>Sign out</button></div>
      </aside>
      <div className="min-w-0 pb-[calc(64px+env(safe-area-inset-bottom))] md:pb-0">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between bg-primary px-4 text-white md:hidden"><span className="flex items-center gap-2 font-bold"><span className="grid size-8 place-items-center rounded-lg bg-cream"><Mark size={26} /></span> Hi-Five Admin</span><a href="/" target="_blank" rel="noopener" className="min-h-11 content-center text-sm font-semibold underline">View site</a></header>
        <main id="main" tabIndex={-1} className="mx-auto max-w-[1400px] p-4 md:p-6"><Outlet /></main>
      </div>
      <nav aria-label="Admin" className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-line bg-white pb-[env(safe-area-inset-bottom)] md:hidden">
        {MOBILE.map(([to, l, i]) => <NavLink key={to} to={to} end={to === '/'} className={({ isActive }) => `flex min-h-16 flex-col items-center justify-center gap-0.5 text-[11px] font-semibold ${isActive ? 'text-primary' : 'text-ink-soft'}`}><span aria-hidden className="text-lg">{i}</span>{to === '/editor' ? 'Editor' : l}</NavLink>)}
        <button className="flex min-h-16 flex-col items-center justify-center gap-0.5 text-[11px] font-semibold text-ink-soft" onClick={() => setMore(true)} aria-haspopup="dialog"><span aria-hidden className="text-lg">⋯</span>More</button>
      </nav>
      <Sheet open={more} onOpenChange={setMore} title="More">
        <ul className="mt-3 grid gap-1">{NAV.slice(4).map(([to, l]) => <li key={to}><NavLink to={to} onClick={() => setMore(false)} className={link}>{l}</NavLink></li>)}<li><button className="btn mt-2 w-full" onClick={out}>Sign out ({me.email})</button></li></ul>
      </Sheet>
      <Toasts />
    </div>
  );
}
