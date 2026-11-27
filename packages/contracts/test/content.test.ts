import { describe, expect, it } from 'vitest';
import { Content, EnquiryInput, can, priceLabel, productMessage, whatsappUrl, toPublic } from '../src';
import { defaultContent } from '../src/defaults';

describe('content model', () => {
  it('default content satisfies the schema', () => {
    expect(Content.safeParse(defaultContent).success).toBe(true);
  });
  it('rejects unknown category and duplicate ids', () => {
    const bad = structuredClone(defaultContent);
    bad.products[0]!.categoryId = 'nope';
    bad.products[1]!.id = bad.products[0]!.id;
    const r = Content.safeParse(bad);
    expect(r.success).toBe(false);
  });
  it('public snapshot hides non-active products', () => {
    const c = structuredClone(defaultContent);
    const before = c.products.filter((p) => p.status === 'active').length;
    c.products[0]!.status = 'hidden';
    expect(toPublic(c).products.length).toBe(before - 1);
  });
});
describe('rbac', () => {
  it('editors cannot publish or manage users', () => {
    expect(can('editor', 'content:publish')).toBe(false);
    expect(can('editor', 'users:manage')).toBe(false);
    expect(can('owner', 'users:manage')).toBe(true);
    expect(can(undefined, 'content:write')).toBe(false);
  });
});
describe('whatsapp', () => {
  const site = defaultContent.site;
  it('builds encoded product link', () => {
    const url = whatsappUrl(site, productMessage(site, defaultContent.products[0]!));
    expect(url.startsWith('https://wa.me/917006302900?text=')).toBe(true);
    expect(decodeURIComponent(url)).toContain('Gala');
  });
  it('price label honours ask mode', () => {
    expect(priceLabel(site, { pricing: { mode: 'ask' } })).toBe('Ask on WhatsApp');
    expect(priceLabel(site, { pricing: { mode: 'fixed', amountInr: 1500, unit: 'plant' } })).toContain('1,500');
    expect(priceLabel({ pricingDisplay: 'always-ask' }, { pricing: { mode: 'fixed', amountInr: 1, unit: 'x' } })).toBe('Ask on WhatsApp');
  });
});
describe('enquiry', () => {
  it('rejects filled honeypot and bad phone', () => {
    const base = { name: 'Asif', phone: '+91 70063 02900', topic: 'plants', message: 'Need 500 gala plants', turnstileToken: 't' };
    expect(EnquiryInput.safeParse(base).success).toBe(true);
    expect(EnquiryInput.safeParse({ ...base, website: 'spam' }).success).toBe(false);
    expect(EnquiryInput.safeParse({ ...base, phone: 'abc' }).success).toBe(false);
  });
});
