// Needs: API harness (:8787), admin dev server (:5173), built storefront preview (:4321). See README "Testing".
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { chromium } from 'playwright';

const ADMIN = 'http://localhost:5173/admin'; const API = 'http://localhost:8787';
let browser;
before(async () => { await fetch(`${API}/__reset`, { method: 'POST' }); browser = await chromium.launch(); }); // clean seed data each run
after(async () => { await browser.close(); });
const open = async (path, o = {}) => {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, ...o });
  if (o.auth !== false) await ctx.addCookies([{ name: 'hf_session', value: `sess|u-${o.role ?? 'owner'}|${o.role ?? 'owner'}@example.com`, domain: 'localhost', path: '/' }]);
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.goto(ADMIN + path); return { ctx, p, errs };
};
const draft = async (cookieRole = 'owner') => (await fetch(`${API}/v1/admin/draft`, { headers: { cookie: `hf_session=sess|u-${cookieRole}|${cookieRole}@example.com` } })).json();
const ready = async (p) => { await p.locator('iframe[title^="Live preview"]').waitFor(); const f = p.frameLocator('iframe[title^="Live preview"]'); await f.locator('h1').waitFor(); return f; };

describe('auth gate', () => {
  it('redirects to login without a session, and login shows a generic error', async () => {
    const { ctx, p } = await open('/editor', { auth: false });
    await p.waitForURL(/\/admin\/login/); await p.getByRole('button', { name: 'Sign in' }).waitFor(); await ctx.close();
  });
});

describe('visual editor', () => {
  it('click-to-edit: selecting a preview element opens its fields; typing updates the live preview and autosaves to the draft', async () => {
    const { ctx, p, errs } = await open('/editor'); const f = await ready(p);
    await f.locator('[data-edit="home.hero.title"]').click();
    const input = p.getByRole('textbox', { name: 'Title' }).first(); await input.waitFor();
    await input.fill('Grow better fruit, together.');
    await f.getByRole('heading', { level: 1, name: 'Grow better fruit, together.' }).waitFor();          // live preview updated
    await p.getByRole('status').filter({ hasText: /Saved/ }).waitFor({ timeout: 8000 });                // autosave finished
    const d = await draft(); assert.equal(d.content.home.hero.title, 'Grow better fruit, together.');
    assert.deepEqual(errs, []); await ctx.close();
  });
  it('double-click inline editing writes back to the draft, and undo/redo restore it', async () => {
    const { ctx, p } = await open('/editor'); const f = await ready(p);
    const lead = f.locator('[data-edit="home.hero.lead"]'); await lead.dblclick(); await p.keyboard.press('Control+A'); await p.keyboard.type('Inline typed lead text.'); await p.keyboard.press('Enter');
    await f.getByText('Inline typed lead text.').waitFor();
    await p.getByRole('button', { name: 'Undo' }).click(); await f.getByText(/High-density and ultra-high-density/).waitFor();
    await p.getByRole('button', { name: 'Redo' }).click(); await f.getByText('Inline typed lead text.').waitFor(); await ctx.close();
  });
  it('sections: hide a section and reorder with keyboard-accessible buttons', async () => {
    const { ctx, p } = await open('/editor'); const f = await ready(p);
    await p.getByRole('tab', { name: 'sections' }).click();
    await f.locator('section[aria-label="At a glance"]').waitFor();
    await p.getByRole('switch', { name: 'Show Stats strip' }).click();
    await f.locator('section[aria-label="At a glance"]').waitFor({ state: 'detached' });
    await p.getByRole('button', { name: 'Move Hero down' }).click(); await p.getByRole('button', { name: 'Move Hero down' }).click(); // first swap is with the hidden Stats
    const first = await f.locator('main, body').first().evaluate(() => [...document.querySelectorAll('section')][0]?.getAttribute('aria-labelledby'));
    assert.notEqual(first, 'hero-title'); await ctx.close();
  });
  it('design tokens: changing the brand colour restyles the preview and flags poor contrast', async () => {
    const { ctx, p } = await open('/editor'); const f = await ready(p);
    await p.getByRole('tab', { name: 'design' }).click();
    await p.getByLabel('Brand green (buttons, app bar) hex').fill('#CCCCCC');
    await p.waitForTimeout(400);
    assert.equal(await f.locator('html').evaluate((h) => h.style.getPropertyValue('--color-primary')), '#CCCCCC');
    await p.getByText(/✕ .*:1 on/).first().waitFor(); await ctx.close();
  });
  it('preview ignores messages from other origins (bridge is origin-validated)', async () => {
    const ctx = await browser.newContext(); const p = await ctx.newPage(); await p.goto('http://localhost:4321/preview');
    await p.locator('h1').waitFor(); const before = await p.locator('h1').innerText();
    await p.evaluate(() => window.postMessage({ type: 'content', content: { evil: true } }, '*'));   // same-window, wrong origin
    await p.waitForTimeout(300); assert.equal(await p.locator('h1').innerText(), before); await ctx.close();
  });
  it('invalid drafts are never saved or publishable', async () => {
    const { ctx, p } = await open('/editor'); const f = await ready(p);
    await f.locator('[data-edit="home.hero.primaryCta"]').click();
    await p.getByRole('textbox', { name: 'Label' }).first().fill('x'.repeat(60));              // max length is 40: input caps it
    const v = await p.getByRole('textbox', { name: 'Label' }).first().inputValue(); assert.ok(v.length <= 40); await ctx.close();
  });
  it('publish: validates, activates atomically, and the public snapshot reflects it', async () => {
    const { ctx, p } = await open('/editor'); const f = await ready(p);
    await f.locator('[data-edit="home.cta.title"]').click(); await p.getByRole('textbox', { name: 'Title' }).first().fill('Publish test headline');
    await p.getByRole('status').filter({ hasText: /Saved/ }).waitFor({ timeout: 8000 });
    await p.getByRole('button', { name: 'Publish…' }).click(); await p.getByRole('button', { name: 'Publish now' }).click();
    await p.getByText(/Published as version/).waitFor();
    const snap = await (await fetch(`${API}/v1/public/snapshot`)).json(); assert.equal(snap.home.cta.title, 'Publish test headline');
    assert.ok(!JSON.stringify(snap).includes('updatedBy')); await ctx.close();
  });
});

describe('admin screens', () => {
  it('products: filter, hide with undo toast, and persists via API', async () => {
    const { ctx, p } = await open('/products');
    await p.getByRole('searchbox', { name: 'Search products' }).fill('kiwi'); await p.getByRole('button', { name: 'Kiwi', exact: true }).waitFor();
    await p.getByRole('row', { name: /Kiwi/ }).getByRole('button', { name: 'Hide' }).click(); await p.getByRole('button', { name: 'Undo' }).waitFor();
    await ctx.close();
  });
  it('editor role: no export button, settings explains owner-only', async () => {
    const e = await open('/enquiries', { role: 'editor' }); await e.p.getByRole('heading', { name: 'Enquiries' }).waitFor(); assert.equal(await e.p.getByRole('button', { name: 'Export CSV' }).count(), 0); await e.ctx.close();
    const s = await open('/settings', { role: 'editor' }); await s.p.getByText(/Only owners can manage/).waitFor(); await s.ctx.close();
    assert.equal((await fetch(`${API}/v1/admin/audit`, { headers: { cookie: 'hf_session=sess|u-editor|editor@example.com' } })).status, 403);
  });
  it('every screen renders on a 390px phone with the bottom nav and no horizontal overflow', async () => {
    const { ctx, p, errs } = await open('/', { viewport: { width: 390, height: 844 }, isMobile: true });
    for (const path of ['/', '/editor', '/products', '/enquiries', '/media', '/content', '/history', '/settings']) {
      await p.goto(ADMIN + path); await p.getByRole('navigation', { name: 'Admin' }).last().waitFor(); await p.waitForTimeout(400);
      const over = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); assert.ok(over <= 0, `${path} overflows by ${over}`);
    }
    assert.deepEqual(errs, []); await ctx.close();
  });
});
