import type { APIRoute } from 'astro';
import { loadContent } from '../lib/content';
export const GET: APIRoute = async () => {
  const c = await loadContent();
  return new Response(JSON.stringify({ name: c.site.name, short_name: c.site.shortName, description: c.site.seo.description, start_url: '/', scope: '/', display: 'standalone', background_color: c.site.theme.cream, theme_color: c.site.theme.primary, lang: 'en-IN',
    icons: [{ src: '/icon-192.png', sizes: '192x192', type: 'image/png' }, { src: '/icon-512.png', sizes: '512x512', type: 'image/png' }, { src: '/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }],
    shortcuts: [{ name: 'Shop', url: '/shop' }, { name: 'Contact', url: '/contact' }] }), { headers: { 'content-type': 'application/manifest+json' } });
};
