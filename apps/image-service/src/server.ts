import { createServer } from 'node:http';
import { AwsClient } from 'aws4fetch';
import { sign } from '@hifive/auth';
import { handle, type Storage } from './service.ts';

const env = (k: string) => { const v = process.env[k]; if (!v) throw new Error(`Missing env ${k}`); return v; };
const r2 = new AwsClient({ accessKeyId: env('R2_ACCESS_KEY_ID'), secretAccessKey: env('R2_SECRET_ACCESS_KEY'), service: 's3', region: 'auto' });
const base = `${env('R2_ENDPOINT')}/${env('R2_BUCKET')}`;
const storage: Storage = {
  get: async (k) => { const r = await r2.fetch(`${base}/${k}`); if (!r.ok) throw new Error(`R2 get ${r.status}`); return new Uint8Array(await r.arrayBuffer()); },
  put: async (k, body, ct) => { const r = await r2.fetch(`${base}/${k}`, { method: 'PUT', body, headers: { 'content-type': ct } }); if (!r.ok) throw new Error(`R2 put ${r.status}`); },
};
const secret = env('INTERNAL_SECRET');
const complete = async (id: string, width: number, height: number) => {
  const ticket = await sign(secret, { id }, 120);
  const r = await fetch(`${env('API_BASE')}/v1/internal/media/${id}/complete`, { method: 'POST', headers: { authorization: `Bearer ${ticket}`, 'content-type': 'application/json' }, body: JSON.stringify({ width, height }), signal: AbortSignal.timeout(10_000) });
  if (!r.ok) throw new Error(`API callback ${r.status}`);
};

createServer(async (req, res) => {
  const chunks: Buffer[] = []; let size = 0;
  for await (const c of req) { size += (c as Buffer).length; if (size > 4096) { res.writeHead(413).end(); return; } chunks.push(c as Buffer); }
  let body: unknown = null; try { body = JSON.parse(Buffer.concat(chunks).toString() || 'null'); } catch { /* handled */ }
  try {
    const r = await handle({ storage, secret, complete }, { method: req.method ?? '', url: req.url ?? '', auth: req.headers.authorization ?? '', body });
    res.writeHead(r.status, { 'content-type': 'application/json' }).end(JSON.stringify(r.json));
  } catch (e) { console.error(JSON.stringify({ level: 'error', msg: e instanceof Error ? e.message : 'failed' })); res.writeHead(500, { 'content-type': 'application/json' }).end('{"error":"processing_failed"}'); }
}).listen(Number(process.env.PORT ?? 8080), () => console.log('image-service listening'));
