import type { Product, Site } from './content';

const digits = (s: string) => s.replace(/\D/g, '');

/** Builds a click-to-chat URL. Never include user PII in the message body. */
export function whatsappUrl(site: Pick<Site, 'whatsapp'>, message: string): string {
  return `https://wa.me/${digits(site.whatsapp)}?text=${encodeURIComponent(message)}`;
}

export function productMessage(site: Pick<Site, 'shortName'>, p: Pick<Product, 'name' | 'whatsappNote'>, pageUrl?: string): string {
  const base = p.whatsappNote?.trim() || `Hello ${site.shortName}, I would like rates and availability for ${p.name}.`;
  return pageUrl ? `${base}\n${pageUrl}` : base;
}

export function priceLabel(site: Pick<Site, 'pricingDisplay'>, p: Pick<Product, 'pricing'>): string {
  if (site.pricingDisplay === 'always-ask' || p.pricing.mode === 'ask') return 'Ask on WhatsApp';
  return `₹${p.pricing.amountInr.toLocaleString('en-IN')} / ${p.pricing.unit}`;
}
