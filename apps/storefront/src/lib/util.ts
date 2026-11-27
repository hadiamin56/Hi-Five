import type { Content, Product } from '@hifive/contracts';
export const telHref = (p: string) => `tel:${p.replace(/[^\d+]/g, '')}`;
export const mapsDirections = (s: Content['site']) => `https://www.google.com/maps/dir/?api=1&destination=${s.address.lat},${s.address.lng}`;
export const addressLine = (s: Content['site']) => `${s.address.street}, ${s.address.city}, ${s.address.region} ${s.address.postalCode}`;
export const byOrder = (a: Product, b: Product) => a.order - b.order;
export const isInternal = (href: string) => href.startsWith('/');
