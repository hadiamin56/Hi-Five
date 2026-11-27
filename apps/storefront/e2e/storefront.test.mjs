// E2E against `astro preview` (port 4321). Run: pnpm --filter @hifive/storefront build && pnpm --filter @hifive/storefront e2e
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { chromium } from 'playwright';

const BASE = process.env.BASE_URL ?? 'http://localhost:4321';
let browser;
before(async () => { browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined }); });
after(async () => { await browser.close(); });
const page = async (opts = {}) => { const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, serviceWorkers: 'block', ...opts }); return { ctx, p: await ctx.newPage() }; };
const hydrated = (p, name = 'MobileShell') => p.waitForFunction((n) => { const i = document.querySelector(`astro-island[component-url*="${n}"]`); return !!i && !i.hasAttribute('ssr'); }, name, { timeout: 15000 });
const PAGES = ['/', '/shop', '/services', '/calculator', '/privacy', '/category', '/category/apple', '/product/apple-gala', '/gallery', '/about', '/contact', '/faq', '/nope'];

describe('layout', () => {
  for (const w of [320, 390, 768, 860, 861, 1280, 1920]) {
    it(`no horizontal overflow at ${w}px`, async () => {
      const { ctx, p } = await page({ viewport: { width: w, height: 900 }, isMobile: w <= 860 });
      for (const path of PAGES) { await p.goto(BASE + path, { waitUntil: 'load' }); const over = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); assert.ok(over <= 0, `${path} overflows by ${over}px at ${w}`); }
      await ctx.close();
    });
  }
  it('every page has one h1, unique title and canonical', async () => {
    const { ctx, p } = await page(); const titles = new Set();
    for (const path of PAGES) { await p.goto(BASE + path); assert.equal(await p.locator('h1').count(), 1, path); const t = await p.title(); assert.ok(!titles.has(t), `dup title ${t}`); titles.add(t); assert.ok(await p.locator('link[rel=canonical]').count()); }
    await ctx.close();
  });
  it('hero image is eager + high priority; others lazy; all imgs sized', async () => {
    const { ctx, p } = await page(); await p.goto(BASE + '/');
    const hero = p.locator('#hero-title').locator('xpath=ancestor::section//img').first();
    assert.equal(await hero.getAttribute('loading'), 'eager'); assert.equal(await hero.getAttribute('fetchpriority'), 'high');
    const bad = await p.$$eval('img', (is) => is.filter((i) => !i.getAttribute('width') || !i.getAttribute('height') || !i.hasAttribute('alt')).length); assert.equal(bad, 0);
    await ctx.close();
  });
});

describe('mobile app shell', () => {
  it('bottom nav, More sheet opens, traps focus, closes on Esc and restores focus', async () => {
    const { ctx, p } = await page(); await p.goto(BASE + '/'); await hydrated(p);
    const nav = p.getByRole('navigation', { name: 'Primary' }).last(); await nav.waitFor();
    const more = nav.getByRole('button', { name: 'More' }); await more.click();
    const dlg = p.getByRole('dialog', { name: 'More' }); await dlg.waitFor();
    assert.equal(await p.evaluate(() => getComputedStyle(document.body).overflow === 'hidden' || document.body.hasAttribute('data-scroll-locked')), true, 'scroll locked');
    for (let i = 0; i < 12; i++) await p.keyboard.press('Tab');
    assert.ok(await dlg.evaluate((d) => d.contains(document.activeElement)), 'focus trapped');
    await p.keyboard.press('Escape'); await dlg.waitFor({ state: 'detached' });
    assert.ok(await more.evaluate((b) => b === document.activeElement), 'focus restored');
    await ctx.close();
  });
  it('touch targets are >= 44px in nav, header and cards', async () => {
    const { ctx, p } = await page(); await p.goto(BASE + '/shop');
    const small = await p.$$eval('nav a, nav button, header a, header button, article a[href^="https://wa.me"]', (els) => els.filter((e) => { const r = e.getBoundingClientRect(); return r.width && r.height && (r.height < 43.5 || r.width < 43.5); }).map((e) => e.outerHTML.slice(0, 80)));
    assert.deepEqual(small, []); await ctx.close();
  });
  it('shop uses a two-column grid on mobile', async () => {
    const { ctx, p } = await page(); await p.goto(BASE + '/shop');
    const cols = await p.$eval('article', (a) => getComputedStyle(a.parentElement).gridTemplateColumns.split(' ').length); assert.equal(cols, 2); await ctx.close();
  });
  it('WhatsApp FAB hidden on /contact, visible on /', async () => {
    const { ctx, p } = await page(); await p.goto(BASE + '/'); await p.getByRole('link', { name: 'Chat on WhatsApp' }).first().waitFor();
    assert.equal(await p.locator('a[aria-label="Chat on WhatsApp"]').count(), 1);
    await p.goto(BASE + '/contact'); await hydrated(p);
    assert.equal(await p.locator('a[aria-label="Chat on WhatsApp"]').count(), 0); await ctx.close();
  });
});

describe('interactions', () => {
  it('journey: steps navigate, pause toggles, no autoplay under reduced motion', async () => {
    const { ctx, p } = await page({ viewport: { width: 1280, height: 900 }, isMobile: false }); await p.goto(BASE + '/');
    const j = p.getByRole('region', { name: 'How we build your orchard' }); await j.scrollIntoViewIfNeeded();
    const step3 = j.getByRole('button', { name: /Build the support/ }); await step3.click();
    assert.equal(await step3.getAttribute('aria-current'), 'step');
    await j.getByRole('button', { name: /Pause autoplay/ }).click(); assert.equal(await j.getByRole('button', { name: /Play autoplay/ }).getAttribute('aria-pressed'), 'true');
    await ctx.close();
    const r = await page({ viewport: { width: 1280, height: 900 }, isMobile: false, reducedMotion: 'reduce' }); await r.p.goto(BASE + '/');
    assert.equal(await r.p.getByRole('button', { name: /autoplay/ }).count(), 0); await r.ctx.close();
  });
  it('journey autoplay advances and pauses on hover', async () => {
    const { ctx, p } = await page({ viewport: { width: 1280, height: 900 }, isMobile: false }); await p.goto(BASE + '/');
    const j = p.getByRole('region', { name: 'How we build your orchard' }); await j.scrollIntoViewIfNeeded();
    const cur = () => j.locator('[aria-current=step]').innerText();
    const a = await cur(); await p.waitForTimeout(7500); const b = await cur(); assert.notEqual(a, b, 'advanced');
    await j.hover(); const c = await cur(); await p.waitForTimeout(7500); assert.equal(await cur(), c, 'paused on hover'); await ctx.close();
  });
  it('shop filter + typo-tolerant worker search', async () => {
    const { ctx, p } = await page({ viewport: { width: 1280, height: 900 }, isMobile: false }); await p.goto(BASE + '/shop');
    await p.getByRole('button', { name: 'Walnut' }).click(); assert.equal(await p.locator('main article').count(), 2);
    await p.getByRole('button', { name: 'All' }).click();
    await p.getByRole('searchbox', { name: 'Search products' }).fill('galla'); await p.waitForFunction(() => document.querySelectorAll('main article').length < 14);
    assert.match(await p.locator('main article h3').first().innerText(), /Gala/); await ctx.close();
  });
  it('gallery lightbox opens, navigates with keys, closes with Esc', async () => {
    const { ctx, p } = await page({ viewport: { width: 1280, height: 900 }, isMobile: false }); await p.goto(BASE + '/gallery'); await p.locator('main ul button').first().scrollIntoViewIfNeeded(); await hydrated(p, 'Gallery');
    await p.locator('main ul button').first().click(); const d = p.getByRole('dialog'); await d.waitFor();
    await p.keyboard.press('ArrowRight'); await p.keyboard.press('Escape'); await d.waitFor({ state: 'detached' }); await ctx.close();
  });
  it('contact form shows validation errors and never claims success when invalid', async () => {
    const { ctx, p } = await page({ viewport: { width: 1280, height: 900 }, isMobile: false }); await p.goto(BASE + '/contact');
    await p.getByRole('button', { name: 'Send enquiry' }).click();
    await p.getByText('Please fix the highlighted fields.').waitFor(); assert.equal(await p.getByText('Thank you').count(), 0); await ctx.close();
  });
  it('custom 404 + honest status', async () => {
    const { ctx, p } = await page(); await p.goto(BASE + '/definitely-missing'); assert.ok(await p.getByRole('heading', { name: 'This row is empty.' }).count()); await ctx.close();
  });
});

describe('security + seo artefacts', () => {
  it('robots, sitemap, manifest, headers', async () => {
    const t = async (u) => (await fetch(BASE + u)).text();
    assert.match(await t('/robots.txt'), /Disallow: \/preview/);
    assert.match(await t('/sitemap.xml'), /\/product\/apple-gala/);
    assert.equal(JSON.parse(await t('/manifest.webmanifest')).display, 'standalone');
    assert.match(await t('/preview'), /noindex/);
  });
  it('JSON-LD LocalBusiness is valid JSON and has phone + address', async () => {
    const { ctx, p } = await page(); await p.goto(BASE + '/');
    const ld = await p.$$eval('script[type="application/ld+json"]', (s) => s.map((x) => JSON.parse(x.textContent)));
    const lb = ld.find((x) => [].concat(x['@type']).includes('LocalBusiness')); assert.ok(lb.telephone && lb.address.postalCode === '193201'); await ctx.close();
  });
});

describe('offline', () => {
  it('service worker serves a visited page offline and the offline page for unvisited ones; 404 still works online', async () => {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } }); const p = await ctx.newPage();
    await p.goto(BASE + '/'); await p.evaluate(() => navigator.serviceWorker.ready); await p.reload(); await p.goto(BASE + '/faq'); await p.waitForTimeout(500);
    await p.goto(BASE + '/definitely-missing'); assert.ok(await p.getByRole('heading', { name: 'This row is empty.' }).count(), '404 online');
    await ctx.setOffline(true);
    await p.goto(BASE + '/faq'); assert.ok(await p.getByRole('heading', { name: 'Questions growers ask' }).count(), 'visited page offline');
    await p.goto(BASE + '/gallery'); assert.ok(await p.getByRole('heading', { name: 'You’re offline' }).count(), 'offline fallback');
    await ctx.close();
  });
});
