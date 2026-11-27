import * as Sentry from '@sentry/cloudflare';
import { createApp } from './app';
import { runtimeDeps } from './infra/runtime';
import { drain } from './services/publish';
import type { Bindings, Deps } from './types';

let memo: { env: Bindings; deps: Deps } | undefined;
const deps = (env: Bindings) => (memo && memo.env === env ? memo.deps : (memo = { env, deps: runtimeDeps(env) }).deps);
const app = createApp((c) => deps(c.env));

const handler: ExportedHandler<Bindings> = {
  // Production routes mount the API under /api/* on the site's own domain (same-site cookies, no CORS). Strip the prefix.
  fetch: (req, env, ctx) => { const u = new URL(req.url); if (u.pathname.startsWith('/api/')) { u.pathname = u.pathname.slice(4); return app.fetch(new Request(u, req), env, ctx); } return app.fetch(req, env, ctx); },
  // Cron (every minute): drain the transactional outbox. Safe to overlap with waitUntil drains (leases).
  scheduled: async (_e, env, ctx) => { ctx.waitUntil(drain(deps(env))); },
};
export default Sentry.withSentry((env: Bindings) => ({ dsn: env.SENTRY_DSN, environment: env.ENVIRONMENT, tracesSampleRate: 0.05, sendDefaultPii: false, release: undefined }), handler);
