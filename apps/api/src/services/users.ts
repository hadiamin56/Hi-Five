import { ROLES, type Role } from '@hifive/contracts';
import { AuthError, authorize, type UserRecord } from '@hifive/auth';
import { HttpError, E } from '../errors';
import type { Actor, Deps } from '../types';
import { audit, need } from './guard';

export const SESSION_TTL_MS = 12 * 3600_000;
type U = UserRecord & { createdAt: string; invitedBy?: string };

/** Exchange a fresh Firebase ID token for a server session cookie, only for provisioned accounts. */
export async function createSession(d: Deps, idToken: string) {
  const v = await d.auth.verifyIdToken(idToken).catch(() => { throw new HttpError('unauthorized', 'Invalid credentials'); });
  if (d.now().getTime() / 1000 - v.authTime > 300) throw new HttpError('unauthorized', 'Please sign in again'); // recent sign-in required
  const rec = (await d.store.get(`users/${v.uid}`)) as U | null;
  try { authorize(v, rec); } catch (e) { throw new HttpError('unauthorized', e instanceof AuthError ? 'This account has no access' : 'Invalid credentials'); }
  const cookie = await d.auth.createSessionCookie(idToken, SESSION_TTL_MS);
  return { cookie, maxAge: SESSION_TTL_MS / 1000, user: { uid: v.uid, email: v.email, role: rec!.role } };
}

export async function actorFromCookie(d: Deps, cookie: string): Promise<Actor> {
  const v = await d.auth.verifySessionCookie(cookie).catch(() => { throw new HttpError('unauthorized', 'Session expired'); });
  const rec = (await d.store.get(`users/${v.uid}`)) as U | null; // role lookup per request: role changes & revocation take effect immediately
  try { return authorize(v, rec); } catch { throw new HttpError('unauthorized', 'Session no longer valid'); }
}

export async function listUsers(d: Deps, a: Actor) { need(a, 'users:manage'); return (await d.store.query('users', { orderBy: [['email', 'asc']], limit: 100 })).map((r) => ({ uid: r.id, ...r.data })); }

export async function inviteUser(d: Deps, a: Actor, email: string, role: Role) {
  need(a, 'users:manage'); if (!d.provisionIdentity) throw new HttpError('unavailable', 'Identity provisioning is not configured');
  const e = email.toLowerCase(); const { uid, resetLink } = await d.provisionIdentity(e);
  await d.store.set(`users/${uid}`, { email: e, role, disabled: false, createdAt: d.now().toISOString(), invitedBy: a.email } as never);
  await audit(d, a, 'user.invite', e, { role }); return { uid, email: e, role, passwordSetupLink: resetLink };
}

async function owners(d: Deps) { return (await d.store.query('users', { where: [['role', '==', 'owner'], ['disabled', '==', false]] })).map((r) => r.id); }
export async function patchUser(d: Deps, a: Actor, uid: string, patch: { role?: Role; disabled?: boolean }) {
  need(a, 'users:manage');
  const cur = (await d.store.get(`users/${uid}`)) as U | null; if (!cur) throw E.notFound('User');
  if (patch.role && !ROLES.includes(patch.role)) throw new HttpError('bad_request', 'Unknown role');
  const losingOwner = cur.role === 'owner' && ((patch.role && patch.role !== 'owner') || patch.disabled);
  if (losingOwner && (await owners(d)).filter((x) => x !== uid).length === 0) throw new HttpError('conflict', 'There must always be at least one active owner');
  if (uid === a.uid && patch.disabled) throw new HttpError('conflict', 'You cannot disable your own account');
  const revoke = patch.disabled || (patch.role && patch.role !== cur.role) ? { sessionsValidAfter: Math.floor(d.now().getTime() / 1000) } : {};
  await d.store.update(`users/${uid}`, { ...patch, ...revoke }); await audit(d, a, 'user.update', cur.email, patch); return { uid };
}
export async function revokeSessions(d: Deps, a: Actor, uid: string) {
  need(a, 'users:manage'); if (!(await d.store.get(`users/${uid}`))) throw E.notFound('User');
  await d.store.update(`users/${uid}`, { sessionsValidAfter: Math.floor(d.now().getTime() / 1000) }); await audit(d, a, 'user.revoke', uid); return { ok: true };
}
export async function revokeSelf(d: Deps, uid: string) { if (await d.store.get(`users/${uid}`)) await d.store.update(`users/${uid}`, { sessionsValidAfter: Math.floor(d.now().getTime() / 1000) }); }
