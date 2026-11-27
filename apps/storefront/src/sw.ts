/// <reference lib="webworker" />
import { clientsClaim } from 'workbox-core';
import { ExpirationPlugin } from 'workbox-expiration';
import { cleanupOutdatedCaches, matchPrecache, precacheAndRoute } from 'workbox-precaching';
import { registerRoute, setCatchHandler } from 'workbox-routing';
import { CacheFirst, NetworkFirst, NetworkOnly, StaleWhileRevalidate } from 'workbox-strategies';

declare const self: ServiceWorkerGlobalScope & { __WB_MANIFEST: { url: string; revision: string | null }[] };

/**
 * PUBLIC content only. Hard rules:
 *  - never cache cross-origin API calls (enquiries, auth, admin) — they are simply not routed here;
 *  - HTML is network-first (fresh when online, last-seen copy when offline);
 *  - hashed assets are precached/cache-first; version.json is never cached.
 */
self.skipWaiting(); clientsClaim(); cleanupOutdatedCaches();
precacheAndRoute(self.__WB_MANIFEST);

const isSameOrigin = (u: URL) => u.origin === self.location.origin;
registerRoute(({ url }) => isSameOrigin(url) && url.pathname === '/version.json', new NetworkOnly());
registerRoute(({ request, url }) => request.mode === 'navigate' && isSameOrigin(url) && !/^\/(admin|preview|api)(\/|$)/.test(url.pathname),
  new NetworkFirst({ cacheName: 'pages-v1', networkTimeoutSeconds: 4, plugins: [new ExpirationPlugin({ maxEntries: 40 })] }));
registerRoute(({ url }) => isSameOrigin(url) && url.pathname.startsWith('/media/'),
  new CacheFirst({ cacheName: 'media-v1', plugins: [new ExpirationPlugin({ maxEntries: 120, maxAgeSeconds: 60 * 24 * 3600 })] }));
registerRoute(({ url }) => isSameOrigin(url) && /^\/search-index\./.test(url.pathname), new CacheFirst({ cacheName: 'search-v1', plugins: [new ExpirationPlugin({ maxEntries: 3 })] }));
registerRoute(({ url }) => url.hostname === 'tile.openstreetmap.org', new StaleWhileRevalidate({ cacheName: 'tiles-v1', plugins: [new ExpirationPlugin({ maxEntries: 60, maxAgeSeconds: 7 * 24 * 3600 })] }));

setCatchHandler(async ({ request }) => (request.destination === 'document' ? (await matchPrecache('/offline')) ?? Response.error() : Response.error()));
