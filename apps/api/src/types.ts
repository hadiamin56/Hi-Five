import type { Role } from '@hifive/contracts';
import type { FirebaseAuth } from '@hifive/auth';
import type { Blobs, Store } from '@hifive/publishing';

export interface Bindings {
  ENVIRONMENT: 'development' | 'staging' | 'production';
  FIREBASE_PROJECT_ID: string;
  FIREBASE_SERVICE_ACCOUNT?: string; // secret (JSON)
  FIRESTORE_EMULATOR_HOST?: string; FIREBASE_AUTH_EMULATOR_HOST?: string;
  ALLOWED_ORIGINS: string; // comma separated: storefront + admin origins
  TURNSTILE_SECRET: string; UPLOAD_SIGNING_SECRET: string; INTERNAL_SECRET: string;
  REBUILD_WEBHOOK_URL?: string; REBUILD_WEBHOOK_TOKEN?: string; IMAGE_SERVICE_URL?: string; SENTRY_DSN?: string;
  MEDIA: R2Bucket; SNAPSHOTS: R2Bucket; KV: KVNamespace;
}
export interface Actor { uid: string; email: string; role: Role }
export interface Kv { get(k: string): Promise<string | null>; put(k: string, v: string, o?: { expirationTtl?: number }): Promise<void>; delete(k: string): Promise<void> }
export interface Deps {
  env: Pick<Bindings, 'ENVIRONMENT' | 'ALLOWED_ORIGINS' | 'UPLOAD_SIGNING_SECRET' | 'INTERNAL_SECRET' | 'FIREBASE_PROJECT_ID'> & Partial<Bindings>;
  store: Store; snapshots: Blobs; media: MediaBucket; kv: Kv; auth: FirebaseAuth;
  now: () => Date; uid: () => string;
  turnstile: (token: string, ip: string) => Promise<boolean>;
  provisionIdentity?: (email: string) => Promise<{ uid: string; resetLink: string }>;
}
export interface MediaBucket {
  put(key: string, body: Uint8Array, contentType: string): Promise<void>;
  get(key: string): Promise<{ body: ReadableStream | Uint8Array; contentType: string } | null>;
  delete(key: string): Promise<void>;
}
export type Vars = { actor: Actor; requestId: string };
export type AppEnv = { Bindings: Bindings; Variables: Vars };
