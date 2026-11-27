import { api } from './api';

/** Firebase client SDK is used ONLY to verify the password; the resulting ID token is exchanged for an HttpOnly cookie and discarded. */
async function fb() {
  const [{ initializeApp, getApps }, auth] = await Promise.all([import('firebase/app'), import('firebase/auth')]);
  const cfg = JSON.parse((import.meta.env.VITE_FIREBASE_CONFIG as string | undefined) ?? '{"apiKey":"demo","projectId":"demo-hifive","authDomain":"demo-hifive.firebaseapp.com"}');
  const app = getApps()[0] ?? initializeApp(cfg);
  const a = auth.getAuth(app);
  const emu = import.meta.env.VITE_AUTH_EMULATOR as string | undefined;
  if (emu && !(a as unknown as { _emu?: boolean })._emu) { auth.connectAuthEmulator(a, emu, { disableWarnings: true }); (a as unknown as { _emu?: boolean })._emu = true; }
  return { a, auth };
}
export async function signIn(email: string, password: string) {
  const { a, auth } = await fb();
  try {
    const cred = await auth.signInWithEmailAndPassword(a, email, password);
    return await api<{ user: Me }>('/v1/auth/session', { method: 'POST', body: { idToken: await cred.user.getIdToken(true) } });
  } finally { await auth.signOut(a).catch(() => {}); }
}
export async function resetPassword(email: string) { const { a, auth } = await fb(); await auth.sendPasswordResetEmail(a, email).catch(() => {}); /* always succeed: no account enumeration */ }
export const signOut = () => api('/v1/auth/logout', { method: 'POST' });
export interface Me { uid: string; email: string; role: 'owner' | 'editor' }
