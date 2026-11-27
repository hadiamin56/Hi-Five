import { z } from 'zod';

export const CONTENT_SCHEMA_VERSION = 1;

const slug = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(80);
const text = (max: number) => z.string().trim().max(max);
const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/);
const phone = z.string().regex(/^\+?[0-9 ]{8,16}$/);

export const ImageRef = z.object({
  /** media id, resolves to /media/<id>-<w>.webp|jpg */
  id: slug,
  alt: text(240).min(1),
  caption: text(120).optional(),
  width: z.number().int().positive(),
  height: z.number().int().positive(),
});
export type ImageRef = z.infer<typeof ImageRef>;

export const Category = z.object({
  id: slug, name: text(60).min(1), blurb: text(220), image: ImageRef,
  kind: z.enum(['plants', 'infrastructure', 'services']),
});
export type Category = z.infer<typeof Category>;

export const Pricing = z.discriminatedUnion('mode', [
  z.object({ mode: z.literal('ask') }),
  z.object({ mode: z.literal('fixed'), amountInr: z.number().int().positive(), unit: text(24) }),
]);

export const Product = z.object({
  id: slug, name: text(80).min(1), categoryId: slug,
  summary: text(240), description: text(1200),
  highlights: z.array(text(80)).max(6),
  image: ImageRef, pricing: Pricing,
  availability: z.enum(['in-season', 'pre-booking', 'out-of-stock']),
  status: z.enum(['active', 'hidden', 'archived']).default('active'),
  order: z.number().int().nonnegative(),
  whatsappNote: text(200).optional(),
});
export type Product = z.infer<typeof Product>;

export const Site = z.object({
  name: text(80), shortName: text(40), tagline: text(120),
  address: z.object({
    street: text(120), locality: text(60), city: text(60), region: text(60), postalCode: z.string().regex(/^\d{6}$/),
    country: text(2), lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180),
  }),
  phones: z.array(phone).min(1).max(5),
  whatsapp: z.string().regex(/^\d{10,15}$/), // international, digits only
  email: z.string().email().optional(),
  hours: text(120),
  social: z.object({ facebook: z.string().url().optional(), youtube: z.string().url().optional(), instagram: z.string().url().optional() }),
  announcement: z.object({ enabled: z.boolean(), text: text(160), href: text(200).optional() }),
  seo: z.object({ titleSuffix: text(60), description: text(200), ogImage: slug }),
  theme: z.object({ primary: hex, accent: hex, cream: hex, ink: hex }),
  pricingDisplay: z.enum(['fixed-where-set', 'always-ask']),
});
export type Site = z.infer<typeof Site>;

export const SectionKey = z.enum([
  'hero', 'stats', 'featured', 'fruit', 'why', 'journey', 'packages', 'seasonal', 'mosaic', 'training', 'visit', 'social', 'cta',
]);
export type SectionKey = z.infer<typeof SectionKey>;

export const HomeSection = z.object({ key: SectionKey, visible: z.boolean() });

export const Home = z.object({
  hero: z.object({
    eyebrow: text(60), title: text(120), lead: text(280), image: ImageRef, inset: ImageRef.optional(),
    primaryCta: z.object({ label: text(40), href: text(120) }),
    secondaryCta: z.object({ label: text(40), href: text(120) }),
    chips: z.array(text(40)).max(4),
  }),
  stats: z.array(z.object({ value: text(12), label: text(48) })).max(6),
  why: z.array(z.object({ title: text(60), body: text(240) })).max(6),
  journey: z.array(z.object({ title: text(60), body: text(280), image: ImageRef })).min(2).max(8),
  seasonal: z.object({ title: text(80), lead: text(240), productIds: z.array(slug).max(8) }),
  fruit: z.object({ title: text(80), lead: text(200), items: z.array(z.object({ name: text(40), href: text(120), image: ImageRef.optional() })).max(12) }),
  mosaic: z.object({ title: text(80), lead: text(200), items: z.array(z.object({ label: text(40), href: text(120), image: ImageRef })).max(8) }),
  training: z.object({ eyebrow: text(40), title: text(100), lead: text(300), image: ImageRef, points: z.array(text(80)).max(5), cta: z.object({ label: text(40), href: text(120) }) }),
  cta: z.object({ title: text(100), lead: text(200) }),
  sections: z.array(HomeSection).min(1),
});
export type Home = z.infer<typeof Home>;

export const Service = z.object({ id: slug, title: text(60).min(1), summary: text(240), points: z.array(text(100)).max(8), image: ImageRef });
export const Package = z.object({ id: slug, title: text(50).min(1), tag: text(30), summary: text(200), points: z.array(text(80)).max(8), featured: z.boolean() });
export const Faq = z.object({ id: slug, q: text(160), a: text(800) });
export const GALLERY_TAGS = ['orchard', 'nursery', 'fruit', 'training', 'equipment'] as const;
export const GalleryItem = z.object({ image: ImageRef, tag: z.enum(GALLERY_TAGS) });
export const About = z.object({
  title: text(120), lead: text(300), body: z.array(text(900)).max(8), image: ImageRef,
  values: z.array(z.object({ title: text(60), body: text(240) })).max(6),
});

export const ContentShape = z.object({
  schemaVersion: z.literal(CONTENT_SCHEMA_VERSION),
  site: Site, home: Home, about: About,
  services: z.array(Service).max(8),
  packages: z.array(Package).max(6),
  categories: z.array(Category).max(24),
  products: z.array(Product).max(400),
  faq: z.array(Faq).max(40),
  gallery: z.array(GalleryItem).max(60),
});
export const Content = ContentShape.superRefine((c, ctx) => {
  const cats = new Set(c.categories.map((x) => x.id));
  c.products.forEach((p, i) => {
    if (!cats.has(p.categoryId)) ctx.addIssue({ code: 'custom', path: ['products', i, 'categoryId'], message: 'Unknown category' });
  });
  const ids = c.products.map((p) => p.id);
  if (new Set(ids).size !== ids.length) ctx.addIssue({ code: 'custom', path: ['products'], message: 'Duplicate product id' });
  const keys = c.home.sections.map((s) => s.key);
  if (new Set(keys).size !== keys.length) ctx.addIssue({ code: 'custom', path: ['home', 'sections'], message: 'Duplicate section' });
});
export type Content = z.infer<typeof Content>;

/** Public snapshot = only active products, no private fields. */
export const toPublic = (c: Content): Content => ({ ...c, products: c.products.filter((p) => p.status === 'active') });

export const SnapshotManifest = z.object({
  version: z.number().int().positive(),
  contentHash: z.string(),
  publishedAt: z.string(),
  publishedBy: z.string(),
});
export type SnapshotManifest = z.infer<typeof SnapshotManifest>;

/** Draft document = everything except products (products live in their own collection for efficient admin queries). */
export const DraftContent = ContentShape.omit({ products: true });
export type DraftContent = z.infer<typeof DraftContent>;
export const composeContent = (d: DraftContent, products: Product[]): Content => ({ ...d, products });
export const splitContent = (c: Content): { draft: DraftContent; products: Product[] } => { const { products, ...draft } = c; return { draft, products }; };

export const MediaAsset = z.object({
  id: slug, filename: text(160), contentType: z.enum(['image/jpeg', 'image/png', 'image/webp']),
  bytes: z.number().int().positive(), width: z.number().int().positive().optional(), height: z.number().int().positive().optional(),
  alt: text(240).default(''), caption: text(120).default(''), tags: z.array(text(30)).max(10).default([]),
  status: z.enum(['uploaded', 'processing', 'ready', 'failed']), createdAt: z.string(), createdBy: z.string(),
});
export type MediaAsset = z.infer<typeof MediaAsset>;
