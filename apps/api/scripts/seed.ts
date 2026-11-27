/** Seeds the draft + products from in-code defaults (first run, or emulator). Never overwrites an existing draft. */
import { readFileSync } from 'node:fs';
import { splitContent } from '@hifive/contracts';
import { defaultContent } from '@hifive/contracts/defaults';
import { parseServiceAccount } from '@hifive/auth';
import { FirestoreStore } from '../src/infra/firestore.ts';

const emu = process.env.FIRESTORE_EMULATOR_HOST;
const sa = emu ? undefined : parseServiceAccount(readFileSync(process.env.FIREBASE_SERVICE_ACCOUNT_FILE ?? '', 'utf8'));
const store = new FirestoreStore({ projectId: sa?.project_id ?? process.env.FIREBASE_PROJECT_ID ?? 'demo-hifive', sa, emulatorHost: emu });
if (await store.get('content/draft')) { console.log('Draft already exists; nothing to do.'); process.exit(0); }
const { draft, products } = splitContent(defaultContent); const at = new Date().toISOString();
await store.set('content/draft', { version: 1, content: draft, updatedAt: at, updatedBy: 'seed' });
for (const p of products) await store.set(`products/${p.id}`, { ...p, rev: 1, updatedAt: at });
console.log(`Seeded draft v1 and ${products.length} products.`);
