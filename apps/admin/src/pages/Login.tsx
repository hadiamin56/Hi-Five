import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { resetPassword, signIn } from '../lib/auth';
import { qk } from '../lib/queries';
import { Field, Spinner } from '../components/ui';
import { Mark } from '../components/Mark';
import { ApiError } from '../lib/api';

export default function Login() {
  const [email, setEmail] = useState(''); const [pw, setPw] = useState(''); const [busy, setBusy] = useState(false); const [err, setErr] = useState(''); const [info, setInfo] = useState('');
  const nav = useNavigate(); const qc = useQueryClient();
  async function submit(e: React.SyntheticEvent) {
    e.preventDefault(); setErr(''); setInfo(''); setBusy(true);
    try { const r = await signIn(email.trim(), pw); qc.setQueryData(qk.me, r.user); nav('/', { replace: true }); }
    catch (x) { setErr(x instanceof ApiError && x.status === 429 ? 'Too many attempts. Wait a few minutes.' : 'Incorrect email or password, or this account has no access.'); } // deliberately generic
    finally { setBusy(false); setPw(''); }
  }
  return (
    <main className="grid min-h-dvh place-items-center p-4">
      <form onSubmit={submit} className="card w-full max-w-sm p-6" aria-busy={busy}>
        <div className="flex items-center gap-2"><Mark /><h1 className="text-xl">Hi-Five Admin</h1></div>
        <p className="mt-1 text-ink-soft">Sign in to manage the website.</p>
        <div role="alert" className="min-h-6 pt-3 text-sm font-semibold text-accent-deep">{err}</div><div role="status" className="text-sm text-primary">{info}</div>
        <div className="grid gap-3">
          <Field label="Email">{(a) => <input {...a} type="email" className="inp" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} />}</Field>
          <Field label="Password">{(a) => <input {...a} type="password" className="inp" autoComplete="current-password" required value={pw} onChange={(e) => setPw(e.target.value)} />}</Field>
        </div>
        <button className="btn btn-primary mt-5 w-full" disabled={busy || !email || !pw}>{busy ? <Spinner /> : 'Sign in'}</button>
        <button type="button" className="mt-3 min-h-11 w-full text-sm font-semibold text-primary underline" onClick={async () => { if (!email) { setErr('Enter your email first.'); return; } await resetPassword(email.trim()); setInfo('If that account exists, a reset email is on its way.'); }}>Forgot password?</button>
      </form>
    </main>
  );
}
