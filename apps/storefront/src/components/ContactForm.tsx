import { EnquiryInput } from '@hifive/contracts';
import { Button } from '@hifive/ui';
import { useEffect, useId, useRef, useState } from 'react';
import { db } from '../lib/db';
import { track } from '../lib/track';

type Status = 'idle' | 'loading' | 'success' | 'error';
declare global { interface Window { turnstile?: { render: (el: HTMLElement, o: Record<string, unknown>) => string; reset: (id?: string) => void } } }
const TOPICS = [['plants', 'Fruit plants'], ['orchard-setup', 'Orchard set-up'], ['consultancy', 'Consultancy / pruning'], ['other', 'Something else']] as const;
const SITEKEY = import.meta.env.PUBLIC_TURNSTILE_SITE_KEY ?? '1x00000000000000000000AA'; // Cloudflare always-pass test key for dev
const API = import.meta.env.PUBLIC_API_URL ?? 'http://localhost:8787';

export default function ContactForm({ productId: pid, productName }: { productId?: string; productName?: string }) {
  const [productId, setProductId] = useState(pid);
  useEffect(() => { const q = new URLSearchParams(location.search).get('product'); if (q && /^[a-z0-9-]{1,80}$/.test(q)) { setProductId(q); setMessage((m) => m || `I would like rates and availability for: ${q.replace(/-/g, ' ')}.`); } }, []);
  const [status, setStatus] = useState<Status>('idle');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [serverMsg, setServerMsg] = useState('');
  const [token, setToken] = useState('');
  const [message, setMessage] = useState(productName ? `I would like rates and availability for ${productName}.` : '');
  const [topic, setTopic] = useState<string>('plants');
  const tsEl = useRef<HTMLDivElement>(null); const tsId = useRef<string | undefined>(undefined); const loaded = useRef(false);
  const id = useId(); const summary = useRef<HTMLDivElement>(null);

  useEffect(() => { if (!productName) db.draft.get('enquiry').then((d) => { if (d) { setMessage(d.message); setTopic(d.topic); } }).catch(() => {}); }, [productName]);
  useEffect(() => { const t = setTimeout(() => { db.draft.put({ key: 'enquiry', topic, message, savedAt: Date.now() }).catch(() => {}); }, 400); return () => clearTimeout(t); }, [topic, message]);

  const loadTurnstile = () => {
    if (loaded.current) return; loaded.current = true;
    const s = document.createElement('script'); s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'; s.async = true;
    s.onload = () => { if (tsEl.current && window.turnstile) tsId.current = window.turnstile.render(tsEl.current, { sitekey: SITEKEY, callback: setToken, 'expired-callback': () => setToken(''), 'error-callback': () => setToken('') }); };
    document.head.append(s);
  };

  async function submit(e: React.SyntheticEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const parsed = EnquiryInput.safeParse({ name: f.get('name'), phone: f.get('phone'), email: f.get('email') || undefined, topic, message, productId, website: f.get('website') ?? '', turnstileToken: token || 'pending' });
    if (!parsed.success) {
      setErrors(Object.fromEntries(parsed.error.issues.map((i) => [String(i.path[0]), i.message]))); setStatus('idle'); summary.current?.focus(); return;
    }
    if (!token) { setErrors({ turnstileToken: 'Please complete the human check.' }); summary.current?.focus(); return; }
    if (!navigator.onLine) { setStatus('error'); setServerMsg('You appear to be offline. Your message has NOT been sent. Reconnect and try again.'); return; }
    setErrors({}); setStatus('loading');
    try {
      const res = await fetch(`${API}/v1/enquiries`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(parsed.data), signal: AbortSignal.timeout(15000) });
      if (!res.ok) { const j = await res.json().catch(() => null) as { error?: { message?: string } } | null; throw new Error(res.status === 429 ? 'Too many requests. Please wait a minute.' : j?.error?.message ?? 'Something went wrong.'); }
      setStatus('success'); track('enquiry_submitted', { topic }); db.draft.delete('enquiry').catch(() => {});
    } catch (err) {
      setStatus('error'); setServerMsg(err instanceof Error ? err.message : 'Network error.'); window.turnstile?.reset(tsId.current); setToken('');
    }
  }

  if (status === 'success') return (
    <div role="status" className="card p-8"><p className="font-display text-3xl">Thank you. We have your enquiry.</p><p className="mt-3 text-ink-soft">The nursery will reply on the number you gave. For anything urgent, call us directly.</p></div>
  );
  const field = 'mt-1.5 min-h-12 w-full rounded-2xl border-[1.5px] border-line bg-paper px-4 text-base focus:border-primary focus:outline-none aria-[invalid=true]:border-accent';
  const err = (k: string) => errors[k] && <p id={`${id}-${k}-e`} className="mt-1 text-sm text-accent">{errors[k]}</p>;
  return (
    <form onSubmit={submit} onFocusCapture={loadTurnstile} noValidate className="grid gap-5" aria-busy={status === 'loading'}>
      <div ref={summary} tabIndex={-1} role="alert" className="outline-none">{Object.keys(errors).length > 0 && <p className="rounded-2xl bg-accent/10 p-3 text-sm font-semibold text-accent-deep">Please fix the highlighted fields.</p>}{status === 'error' && <p className="rounded-2xl bg-accent/10 p-3 text-sm font-semibold text-accent-deep">{serverMsg}</p>}</div>
      <div className="grid gap-5 md:grid-cols-2">
        <label className="block text-sm font-semibold">Your name<input name="name" autoComplete="name" required aria-invalid={!!errors.name} aria-describedby={`${id}-name-e`} className={field} />{err('name')}</label>
        <label className="block text-sm font-semibold">Phone / WhatsApp<input name="phone" type="tel" inputMode="tel" autoComplete="tel" required aria-invalid={!!errors.phone} aria-describedby={`${id}-phone-e`} className={field} />{err('phone')}</label>
      </div>
      <label className="block text-sm font-semibold">Email (optional)<input name="email" type="email" autoComplete="email" aria-invalid={!!errors.email} className={field} />{err('email')}</label>
      <label className="block text-sm font-semibold">What do you need?
        <select value={topic} onChange={(e) => setTopic(e.target.value)} className={field}>{TOPICS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
      <label className="block text-sm font-semibold">Message<textarea value={message} onChange={(e) => setMessage(e.target.value)} rows={5} required aria-invalid={!!errors.message} aria-describedby={`${id}-message-e`} className={`${field} py-3`} />{err('message')}</label>
      <div className="absolute -left-[9999px]" aria-hidden><label>Website<input name="website" tabIndex={-1} autoComplete="off" /></label></div>
      <div><div ref={tsEl} className="min-h-[65px]" />{err('turnstileToken')}</div>
      <Button type="submit" size="lg" loading={status === 'loading'} className="w-full md:w-auto">{status === 'loading' ? 'Sending…' : 'Send enquiry'}</Button>
      <p className="text-xs text-ink-soft">We use your details only to reply to this enquiry. Unsent text is kept on this device until you send it.</p>
    </form>
  );
}
