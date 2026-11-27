import { can, type Permission } from '@hifive/contracts';
import { PATHS } from '@hifive/publishing';
import { E } from '../errors';
import type { Actor, Deps } from '../types';

/** Data-access-layer authorisation: every service call states the permission it needs. */
export const need = (a: Actor, p: Permission) => { if (!can(a.role, p)) throw E.forbidden(); };
export async function audit(d: Deps, a: Pick<Actor, 'email'> | { email: string }, action: string, target: string, meta: Record<string, unknown> = {}) {
  await d.store.set(PATHS.audit(d.uid()), { at: d.now().toISOString(), actor: a.email, action, target, meta });
}
export const slugify = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'item';
export const b64 = { enc: (v: unknown) => btoa(JSON.stringify(v)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''), dec: <T,>(s: string): T | null => { try { return JSON.parse(atob(s.replace(/-/g, '+').replace(/_/g, '/'))) as T; } catch { return null; } } };
