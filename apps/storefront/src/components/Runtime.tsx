import { useStore } from '@nanostores/react';
import { useEffect, useState } from 'react';
import { db } from '../lib/db';
import { initDelegatedTracking } from '../lib/track';
import { $online } from '../lib/stores';

/**
 * Invisible-ish client runtime: reveal-on-scroll, service worker, online state, version drift,
 * web-vitals + (optional) Sentry. All deferred; nothing here blocks first paint.
 */
export default function Runtime({ version, enableSw }: { version: string; enableSw: boolean }) {
  const online = useStore($online);
  const [banner, setBanner] = useState<'offline' | 'back' | 'update' | null>(null);

  useEffect(() => {
    document.documentElement.classList.add('js');
    initDelegatedTracking();
    const on = () => { $online.set(true); setBanner('back'); setTimeout(() => setBanner((b) => (b === 'back' ? null : b)), 3500); checkVersion(); };
    const off = () => { $online.set(false); setBanner('offline'); };
    addEventListener('online', on); addEventListener('offline', off); if (!navigator.onLine) off();

    const checkVersion = async () => {
      try {
        const r = await fetch('/version.json', { cache: 'no-store' }); if (!r.ok) return;
        const { version: live } = await r.json() as { version: string };
        const seen = (await db.meta.get('version'))?.value;
        if (live !== version) setBanner('update'); else if (seen !== live) await db.meta.put({ key: 'version', value: live });
      } catch { /* offline: stale content is fine */ }
    };
    checkVersion(); addEventListener('focus', checkVersion);

    if (enableSw && 'serviceWorker' in navigator) import('workbox-window').then(({ Workbox }) => { const wb = new Workbox('/sw.js'); wb.register().catch(() => {}); });

    const idle = (fn: () => void) => ('requestIdleCallback' in window ? requestIdleCallback(fn) : setTimeout(fn, 1500));
    idle(async () => {
      const dsn = import.meta.env.PUBLIC_SENTRY_DSN;
      if (dsn) { const S = await import('@sentry/browser'); S.init({ dsn, release: version, environment: location.hostname.includes('localhost') ? 'dev' : 'prod', tracesSampleRate: 0.05, sendDefaultPii: false, beforeSend: (e) => { delete e.request?.cookies; return e; } }); }
      const { onLCP, onINP, onCLS } = await import('web-vitals');
      const api = import.meta.env.PUBLIC_API_URL; const send = (m: { name: string; value: number; rating: string }) => api && navigator.sendBeacon(`${api}/v1/vitals`, JSON.stringify({ n: m.name, v: Math.round(m.value * 1000) / 1000, r: m.rating, p: location.pathname }));
      onLCP(send); onINP(send); onCLS(send);
    });

    const plausible = import.meta.env.PUBLIC_PLAUSIBLE_DOMAIN;
    if (plausible && !document.querySelector('script[data-domain]')) { const s = document.createElement('script'); s.defer = true; s.dataset.domain = plausible; s.src = 'https://plausible.io/js/script.js'; document.head.append(s); }

    // Scroll reveal (Motion's inView, ~1KB) — skipped entirely for reduced motion.
    let stop: (() => void) | undefined;
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
      import('motion').then(({ inView }) => { stop = inView('[data-reveal]', (el) => { el.classList.add('is-in'); }, { margin: '0px 0px -8% 0px' }); });
    } else document.querySelectorAll('[data-reveal]').forEach((el) => el.classList.add('is-in'));
    return () => { removeEventListener('online', on); removeEventListener('offline', off); removeEventListener('focus', checkVersion); stop?.(); };
  }, [version, enableSw]);

  if (!banner || (banner === 'offline' && online)) return null;
  const text = { offline: 'You’re offline. Showing saved content. Enquiries can’t be sent until you reconnect.', back: 'Back online.', update: 'New content is available.' }[banner];
  return (
    <div role="status" className="fixed inset-x-3 top-3 z-[100] mx-auto flex max-w-md items-center justify-between gap-3 rounded-2xl bg-ink px-4 py-3 text-sm text-paper shadow-[var(--shadow-lift)] pt-[max(12px,var(--safe-t))]">
      <span>{text}</span>
      {banner === 'update' && <button className="min-h-11 rounded-full bg-paper px-4 font-semibold text-ink" onClick={() => location.reload()}>Refresh</button>}
    </div>
  );
}
