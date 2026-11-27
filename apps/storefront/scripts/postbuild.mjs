// Post-build: Workbox service worker + CSP (inline-script hashes) + _headers. Runs after `astro build`.
import { createHash } from 'node:crypto';
import { readdir, readFile, writeFile, stat } from 'node:fs/promises';
import { join, relative } from 'node:path';

const dist = new URL('../dist/', import.meta.url).pathname;
const walk = async (d) => (await Promise.all((await readdir(d)).map(async (n) => { const p = join(d, n); return (await stat(p)).isDirectory() ? walk(p) : [p]; }))).flat();
const files = await walk(dist);

// ---- CSP hashes for inline scripts (Astro island bootstrap) ----
const hashes = new Set();
for (const f of files.filter((x) => x.endsWith('.html'))) {
  const html = await readFile(f, 'utf8');
  for (const m of html.matchAll(/<script(?![^>]*\bsrc=)([^>]*)>([\s\S]*?)<\/script>/g)) {
    if (/application\/ld\+json/.test(m[1])) continue;
    hashes.add(`'sha256-${createHash('sha256').update(m[2]).digest('base64')}'`);
  }
}
const api = process.env.PUBLIC_API_URL ?? 'http://localhost:8787';
const adminOrigin = process.env.PUBLIC_ADMIN_ORIGIN ?? 'http://localhost:5173';
const csp = (frameAncestors) => [
  `default-src 'self'`, `script-src 'self' ${[...hashes].join(' ')} https://challenges.cloudflare.com https://plausible.io`,
  `style-src 'self' 'unsafe-inline'`, `img-src 'self' data: https://tile.openstreetmap.org`, `font-src 'self'`,
  `connect-src 'self' ${api} https://*.ingest.sentry.io https://*.ingest.de.sentry.io https://plausible.io`,
  `frame-src https://challenges.cloudflare.com`, `worker-src 'self' blob:`, `manifest-src 'self'`, `object-src 'none'`,
  `base-uri 'self'`, `form-action 'self'`, `frame-ancestors ${frameAncestors}`, `upgrade-insecure-requests`,
].join('; ');

const rel = files.map((f) => relative(dist, f));
const topPages = rel.filter((f) => f.endsWith('.html') && !f.includes('/') && !['preview.html'].includes(f)).map((f) => (f === 'index.html' ? '/' : '/' + f.replace(/\.html$/, '')));
const base = ['X-Content-Type-Options: nosniff', 'Referrer-Policy: strict-origin-when-cross-origin', 'Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=()', 'Cross-Origin-Opener-Policy: same-origin', 'Strict-Transport-Security: max-age=31536000; includeSubDomains'];
const block = (path, lines) => `${path}\n${lines.map((l) => '  ' + l).join('\n')}\n`;
const htmlHeaders = [`Content-Security-Policy: ${csp(`'none'`)}`, 'X-Frame-Options: DENY'];
const headers = [
  block('/*', base),
  ...[...new Set([...topPages, '/product/*', '/category/*'])].map((p) => block(p, htmlHeaders)),
  block('/preview', [`Content-Security-Policy: ${csp(adminOrigin)}`, 'X-Robots-Tag: noindex, nofollow']),
  block('/_astro/*', ['Cache-Control: public, max-age=31536000, immutable']),
  block('/media/*', ['Cache-Control: public, max-age=31536000, immutable']),
  block('/fonts/*', ['Cache-Control: public, max-age=31536000, immutable']),
  block('/search-index.*', ['Cache-Control: public, max-age=31536000, immutable']),
  block('/version.json', ['Cache-Control: no-store']),
  block('/sw.js', ['Cache-Control: no-cache']),
].join('\n');
await writeFile(join(dist, '_headers'), headers);
await writeFile(join(dist, '_redirects'), '/index.html / 301\n/home / 301\n');

// ---- Workbox: custom SW (src/sw.ts) bundled by esbuild, manifest injected ----
import { build } from 'esbuild';
import { injectManifest } from 'workbox-build';
const tmp = join(dist, 'sw.src.js');
await build({ entryPoints: [new URL('../src/sw.ts', import.meta.url).pathname], bundle: true, minify: true, format: 'iife', target: 'es2020', outfile: tmp, define: { 'process.env.NODE_ENV': '"production"' } });
const { count, size } = await injectManifest({
  swSrc: tmp, swDest: join(dist, 'sw.js'), globDirectory: dist,
  globPatterns: ['_astro/**/*.{js,css}', 'fonts/*.woff2', 'offline.html', 'manifest.webmanifest', 'favicon-32.png'], globIgnores: ['**/*.map'],
  manifestTransforms: [async (m) => ({ manifest: m.map((e) => (e.url === 'offline.html' ? { ...e, url: '/offline' } : e)), warnings: [] })],
});
await (await import('node:fs/promises')).rm(tmp);
console.log(`postbuild: ${hashes.size} inline-script hashes, SW precaches ${count} files (${(size / 1024).toFixed(0)} KiB)`);
