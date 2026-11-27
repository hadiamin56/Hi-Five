import type { APIRoute } from 'astro';
import { loadContent } from '../lib/content';
export const GET: APIRoute = async ({ site }) => {
  const c = await loadContent(); const o = (site ?? new URL('http://localhost:4321')).origin;
  const paths = ['/', '/shop', '/services', '/calculator', '/category', '/gallery', '/about', '/faq', '/contact', '/privacy', ...c.categories.map((x) => `/category/${x.id}`), ...c.products.map((p) => `/product/${p.id}`)];
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${paths.map((p) => `<url><loc>${o}${p === '/' ? '' : p}</loc></url>`).join('')}</urlset>`;
  return new Response(xml, { headers: { 'content-type': 'application/xml; charset=utf-8' } });
};
