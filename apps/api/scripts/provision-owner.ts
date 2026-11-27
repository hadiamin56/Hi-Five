/**
 * One-time, secure owner provisioning (no default passwords, no public bootstrap endpoint).
 *   FIREBASE_SERVICE_ACCOUNT_FILE=./sa.json node --experimental-strip-types scripts/provision-owner.ts owner@example.com
 * Creates the Firebase identity with a random unusable password, writes users/{uid} role=owner, and prints a
 * one-time password-setup link. Run it from a trusted machine; never commit the service-account file.
 */
import { readFileSync } from 'node:fs';
import { SCOPES, accessToken, parseServiceAccount } from '@hifive/auth';
import { FirestoreStore } from '../src/infra/firestore.ts';

const email = process.argv[2]?.toLowerCase();
if (!email || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) { console.error('Usage: provision-owner.ts <email>'); process.exit(1); }
const sa = parseServiceAccount(readFileSync(process.env.FIREBASE_SERVICE_ACCOUNT_FILE ?? '', 'utf8'));
const at = await accessToken(sa, SCOPES.identity); const h = { authorization: `Bearer ${at}`, 'content-type': 'application/json' };
const idt = `https://identitytoolkit.googleapis.com/v1/projects/${sa.project_id}`;
let uid: string;
const c = await fetch(`${idt}/accounts`, { method: 'POST', headers: h, body: JSON.stringify({ email, password: crypto.randomUUID() + crypto.randomUUID() }) });
if (c.ok) uid = ((await c.json()) as { localId: string }).localId;
else { const l = (await (await fetch(`${idt}/accounts:lookup`, { method: 'POST', headers: h, body: JSON.stringify({ email: [email] }) })).json()) as { users?: { localId: string }[] }; if (!l.users?.[0]) throw new Error('Could not create or find identity'); uid = l.users[0].localId; }
await new FirestoreStore({ projectId: sa.project_id, sa }).set(`users/${uid}`, { email, role: 'owner', disabled: false, createdAt: new Date().toISOString(), invitedBy: 'provision-script' });
const o = (await (await fetch(`${idt}/accounts:sendOobCode`, { method: 'POST', headers: h, body: JSON.stringify({ requestType: 'PASSWORD_RESET', email, returnOobLink: true }) })).json()) as { oobLink?: string };
console.log(`Owner ${email} provisioned (uid ${uid}).\nOne-time password setup link (share privately, expires):\n${o.oobLink}`);
