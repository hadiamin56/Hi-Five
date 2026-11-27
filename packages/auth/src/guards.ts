import { can, type Permission, type Role } from '@hifive/contracts';
import { AuthError, type VerifiedUser } from './firebase';

export interface UserRecord { email: string; role: Role; disabled?: boolean; sessionsValidAfter?: number }

/**
 * Authorisation decision for a verified identity against OUR user record (source of truth for roles).
 * Firebase proves who you are; Firestore `users/{uid}` decides whether you may act and with which role.
 * `sessionsValidAfter` (epoch seconds) implements revocation: any token issued before it is rejected.
 */
export function authorize(u: VerifiedUser, rec: UserRecord | null): { uid: string; email: string; role: Role } {
  if (!rec) throw new AuthError('invalid', 'Account is not provisioned');
  if (rec.disabled) throw new AuthError('disabled', 'Account disabled');
  if (rec.email.toLowerCase() !== u.email) throw new AuthError('invalid', 'Account mismatch');
  if (rec.sessionsValidAfter && u.iat < rec.sessionsValidAfter) throw new AuthError('revoked', 'Session revoked');
  return { uid: u.uid, email: u.email, role: rec.role };
}
export const assertCan = (role: Role, perm: Permission) => { if (!can(role, perm)) throw new AuthError('invalid', 'forbidden'); };
