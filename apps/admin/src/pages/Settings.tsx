import { useQuery } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { Confirm, Spinner, fmtDate, toast } from '../components/ui';
import { api } from '../lib/api';
import { errText, qk, useAct, useMe } from '../lib/queries';
import { Field } from '../components/ui';

type Tab = 'users' | 'backup' | 'audit';
export default function Settings() {
  const me = useMe().data; const [tab, setTab] = useState<Tab>('users');
  if (me?.role !== 'owner') return <div className="card p-6"><h1 className="text-xl">Settings</h1><p className="mt-2 text-ink-soft">Only owners can manage users, backups and the audit log. Business details are under Content.</p></div>;
  return (
    <div className="grid gap-4"><h1 className="text-2xl">Settings</h1>
      <div className="flex gap-1" role="tablist">{(['users', 'backup', 'audit'] as const).map((t) => <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)} className={`min-h-10 rounded-full border px-4 font-semibold capitalize ${tab === t ? 'border-primary bg-primary text-white' : 'border-line bg-white'}`}>{t === 'audit' ? 'Audit log' : t === 'backup' ? 'Backup & restore' : 'Users & roles'}</button>)}</div>
      {tab === 'users' ? <Users meUid={me.uid} /> : tab === 'backup' ? <Backup /> : <Audit />}
    </div>
  );
}

interface U { uid: string; email: string; role: 'owner' | 'editor'; disabled?: boolean }
function Users({ meUid }: { meUid: string }) {
  const q = useQuery({ queryKey: qk.users, queryFn: () => api<{ items: U[] }>('/v1/admin/users') }); const [email, setEmail] = useState(''); const [role, setRole] = useState<'editor' | 'owner'>('editor'); const [link, setLink] = useState(''); const [disable, setDisable] = useState<U | null>(null);
  const invite = useAct(() => api<{ passwordSetupLink: string }>('/v1/admin/users', { method: 'POST', body: { email, role } }), [qk.users], (r) => { setLink(r.passwordSetupLink); setEmail(''); });
  const patch = useAct((a: { id: string; body: object }) => api(`/v1/admin/users/${a.id}`, { method: 'PATCH', body: a.body }), [qk.users], () => { toast.ok('Updated. Their sessions were signed out.'); setDisable(null); });
  const revoke = useAct((id: string) => api(`/v1/admin/users/${id}/revoke`, { method: 'POST' }), [], () => toast.ok('All sessions revoked'));
  return (
    <div className="grid gap-4">
      <form className="card grid gap-3 p-4 md:grid-cols-[1fr_160px_auto] md:items-end" onSubmit={(e) => { e.preventDefault(); invite.mutate(undefined, { onError: (x) => toast.err(errText(x)) }); }}>
        <Field label="Invite by email">{(a) => <input {...a} type="email" required className="inp" value={email} onChange={(e) => setEmail(e.target.value)} />}</Field>
        <Field label="Role">{(a) => <select {...a} className="inp" value={role} onChange={(e) => setRole(e.target.value as 'editor')}><option value="editor">Editor</option><option value="owner">Owner</option></select>}</Field>
        <button className="btn btn-primary" disabled={invite.isPending}>Invite</button>
        {link && <div className="md:col-span-3" role="status"><p className="font-semibold text-primary">Share this one-time password-setup link privately:</p><input readOnly className="inp mt-1 font-mono text-xs" value={link} onFocus={(e) => e.currentTarget.select()} aria-label="Password setup link" /></div>}</form>
      {q.isPending ? <Spinner /> : <ul className="grid gap-2" role="list">{q.data?.items.map((u) => <li key={u.uid} className="card flex flex-wrap items-center gap-3 p-3"><b>{u.email}</b><span className="chip">{u.role}</span>{u.disabled && <span className="chip chip-warn">disabled</span>}{u.uid === meUid && <span className="chip chip-gray">you</span>}
        <div className="ml-auto flex flex-wrap gap-2"><select className="inp !w-auto" aria-label={`Role for ${u.email}`} value={u.role} onChange={(e) => patch.mutate({ id: u.uid, body: { role: e.target.value } }, { onError: (x) => toast.err(errText(x)) })}><option>editor</option><option>owner</option></select>
          <button className="btn" onClick={() => revoke.mutate(u.uid)}>Sign out everywhere</button>{u.disabled ? <button className="btn" onClick={() => patch.mutate({ id: u.uid, body: { disabled: false } })}>Enable</button> : u.uid !== meUid && <button className="btn btn-danger" onClick={() => setDisable(u)}>Disable…</button>}</div></li>)}</ul>}
      <Confirm open={!!disable} danger title="Disable this account?" body={<p>{disable?.email} will be signed out immediately and cannot sign in again until re-enabled.</p>} confirmLabel="Disable" onCancel={() => setDisable(null)} onConfirm={() => disable && patch.mutate({ id: disable.uid, body: { disabled: true } }, { onError: (x) => toast.err(errText(x)) })} />
    </div>
  );
}

function Backup() {
  const file = useRef<HTMLInputElement>(null); const [pending, setPending] = useState<{ name: string; env: unknown } | null>(null);
  const restore = useAct((env: unknown) => api<{ products: number }>('/v1/admin/backup/restore', { method: 'POST', body: env }), [qk.draft], (r) => { toast.ok(`Restored ${r.products} products into the draft. Review, then publish.`); setPending(null); setTimeout(() => location.assign('/admin/editor'), 800); });
  const download = async () => { try { const b = await api('/v1/admin/backup'); const u = URL.createObjectURL(new Blob([JSON.stringify(b, null, 2)], { type: 'application/json' })); const a = document.createElement('a'); a.href = u; a.download = `hifive-backup-${new Date().toISOString().slice(0, 10)}.json`; a.click(); URL.revokeObjectURL(u); } catch (e) { toast.err(errText(e)); } };
  return (
    <div className="grid max-w-2xl gap-4"><div className="card p-4"><h2 className="text-lg">Export</h2><p className="mt-1 text-ink-soft">A JSON file with all content and products (photos are stored separately and are not included).</p><button className="btn btn-primary mt-3" onClick={download}>Download backup</button></div>
      <div className="card p-4"><h2 className="text-lg">Restore</h2><p className="mt-1 text-ink-soft">Loads a backup into your <b>draft</b> only. The live site doesn’t change until you publish. The file is checked against the current schema first.</p>
        <button className="btn mt-3" onClick={() => file.current?.click()}>Choose backup file…</button><input ref={file} type="file" accept="application/json" hidden onChange={async (e) => { const f = e.target.files?.[0]; e.target.value = ''; if (!f) return; if (f.size > 5e6) return toast.err('That file is too large to be a backup.'); try { setPending({ name: f.name, env: JSON.parse(await f.text()) }); } catch { toast.err('Not valid JSON.'); } }} /></div>
      <Confirm open={!!pending} title="Restore this backup into the draft?" body={<p>{pending?.name} will replace your current draft. Products missing from the backup are archived, not deleted.</p>} confirmLabel="Restore to draft" busy={restore.isPending} onCancel={() => setPending(null)} onConfirm={() => pending && restore.mutate(pending.env, { onError: (e) => { toast.err(errText(e)); setPending(null); } })} /></div>
  );
}

function Audit() {
  const q = useQuery({ queryKey: qk.audit, queryFn: () => api<{ items: { id: string; at: string; actor: string; action: string; target: string }[] }>('/v1/admin/audit?limit=100') });
  if (q.isPending) return <Spinner />;
  return <div className="card overflow-x-auto"><table className="w-full min-w-[560px] text-left text-sm"><thead className="bg-[#f7f4ea] text-ink-soft"><tr><th className="p-3">When</th><th>Who</th><th>Action</th><th>Target</th></tr></thead><tbody className="divide-y divide-line">{q.data?.items.map((a) => <tr key={a.id}><td className="p-3 whitespace-nowrap">{fmtDate(a.at)}</td><td>{a.actor}</td><td className="font-mono text-xs">{a.action}</td><td className="max-w-[240px] truncate">{a.target}</td></tr>)}</tbody></table></div>;
}
