import type { Content, ImageRef } from './content';
import { CONTENT_SCHEMA_VERSION } from './content';

/** Image ids must exist in packages/image-pipeline/src/art.ts (or be replaced by real uploads). */
const P = (id: string, alt: string, caption?: string): ImageRef => ({ id, alt, caption, width: 1000, height: 1250 });
const L = (id: string, alt: string, caption?: string): ImageRef => ({ id, alt, caption, width: 1600, height: 1000 });

const FRUIT_NOTE = 'Rates, size grades and delivery window are shared on WhatsApp.';
const plant = (
  order: number, id: string, name: string, categoryId: string, summary: string, highlights: string[],
): Content['products'][number] => ({
  id, name, categoryId, summary, description: `${summary} ${FRUIT_NOTE}`, highlights,
  image: P(id, `${name} sapling from Hi-Five Agro Skills nursery`, name),
  pricing: { mode: 'ask' }, availability: 'pre-booking', status: 'active', order,
});

export const defaultContent: Content = {
  schemaVersion: CONTENT_SCHEMA_VERSION,
  site: {
    name: 'Hi-Five Agro Skills', shortName: 'Hi-Five Agro',
    tagline: 'High-density fruit plants and turnkey orchards from Sopore, Kashmir',
    address: {
      street: 'Seelo - Dangerpora Link Road', locality: 'Seelo', city: 'Sopore, Baramulla',
      region: 'Jammu and Kashmir', postalCode: '193201', country: 'IN',
      // Approximate position for Sopore; confirm exact pin with the business.
      lat: 34.3, lng: 74.467,
    },
    phones: ['+91 70063 02900', '+91 70068 29174', '+91 70061 60885'],
    whatsapp: '917006302900',
    hours: 'Call ahead for nursery visits',
    social: {
      facebook: 'https://www.facebook.com/search/top?q=Hi-Five%20Agro%20Skills',
      youtube: 'https://www.youtube.com/results?search_query=Hi-Five+Agro+Skills',
    },
    announcement: { enabled: true, text: 'Pre-booking open for HD & UHD fruit plants. Ask for this season’s rates on WhatsApp.', href: '/shop' },
    seo: {
      titleSuffix: 'Hi-Five Agro Skills · Sopore',
      description: 'HD and UHD fruit plants, rootstocks and turnkey orchard establishment in Sopore, Kashmir. Apple, walnut, cherry, kiwi and more.',
      ogImage: 'hero-orchard',
    },
    theme: { primary: '#1E4D2B', accent: '#B8322A', cream: '#F5F0E3', ink: '#14231A' },
    pricingDisplay: 'fixed-where-set',
  },
  home: {
    hero: {
      eyebrow: 'Horticulture nursery · Sopore, Kashmir',
      title: 'Plant the orchard your land was meant to carry.',
      lead: 'High-density and ultra-high-density fruit plants, rootstocks and complete orchard set-up, from planning to pruning, from one nursery in Sopore.',
      image: L('hero-orchard', 'Rows of young high-density apple trees on a trellis in a Kashmir orchard', 'HD apple block'),
      primaryCta: { label: 'Browse plants', href: '/shop' },
      secondaryCta: { label: 'Plan my orchard', href: '/contact' },
      chips: ['HD & UHD systems', 'Turnkey set-up'],
    },
    stats: [
      { value: '8', label: 'fruit crops in the nursery' },
      { value: 'HD+UHD', label: 'planting systems' },
      { value: '3', label: 'phone lines to reach us' },
      { value: '1', label: 'team, plant to pruning' },
    ],
    why: [
      { title: 'High-density by design', body: 'Plants and rootstocks chosen for HD and UHD orchards, so blocks come into bearing sooner and work easier.' },
      { title: 'Everything for the orchard', body: 'Trellis, G.I. poles, concrete posts, drip irrigation, weed mats and ties, sourced alongside your plants.' },
      { title: 'Advice that stays', body: 'Planning before planting and pruning consultancy after, with ongoing support for commercial growers.' },
      { title: 'Local and reachable', body: 'A nursery on Seelo-Dangerpora Link Road you can visit, call or message on WhatsApp.' },
    ],
    journey: [
      { title: 'Plan the block', body: 'We look at your land, aspect and goals, then choose varieties, rootstocks and spacing for an HD or UHD layout.', image: L('journey-plan', 'Orchard layout being planned across sloping land') },
      { title: 'Choose your plants', body: 'Pick from apple, walnut, cherry, kiwi, persimmon, plum, apricot and pomegranate, with budwood available for apples.', image: L('journey-nursery', 'Saplings lined up in the nursery') },
      { title: 'Build the support', body: 'Trellis systems, G.I. poles, concrete posts and drip lines go in before the trees do.', image: L('journey-trellis', 'Trellis posts and wires across a planting row') },
      { title: 'Plant and protect', body: 'Weed-control mats, ties and correct planting depth give every plant a clean start.', image: L('journey-plant', 'Young sapling planted with weed mat and drip line') },
      { title: 'Train and prune', body: 'Pruning consultancy and ongoing support keep the canopy productive year after year.', image: L('journey-prune', 'Pruning shears on a trained apple branch') },
    ],
    seasonal: {
      title: 'Pre-booking this season',
      lead: 'Popular HD plants to reserve early. Quantities are limited by nursery stock.',
      productIds: ['apple-gala', 'apple-red-delicious', 'walnut-chandler', 'cherry'],
    },
    cta: { title: 'Ready to plant? Talk to the nursery.', lead: 'Tell us your land size and crop. We reply on WhatsApp with availability and rates.' },
    sections: [
      { key: 'hero', visible: true }, { key: 'stats', visible: true }, { key: 'featured', visible: true },
      { key: 'why', visible: true }, { key: 'journey', visible: true }, { key: 'seasonal', visible: true },
      { key: 'visit', visible: true }, { key: 'social', visible: true }, { key: 'cta', visible: true },
    ],
  },
  about: {
    title: 'A nursery built around the modern orchard',
    lead: 'Hi-Five Agro Skills grows and supplies high-density fruit plants and helps growers in Kashmir build orchards that perform.',
    body: [
      'Hi-Five Agro Skills is a horticulture nursery and orchard consultancy on the Seelo-Dangerpora Link Road in Sopore, Baramulla. We specialise in high-density (HD) and ultra-high-density (UHD) fruit plant varieties and rootstocks.',
      'Beyond plants, we handle the structure of a modern orchard: trellis systems, G.I. poles, concrete posts, drip irrigation, weed-control mats and plant ties, so a grower can plan and buy in one place.',
      'We also teach. Plant availability, rates and pruning tutorials are shared regularly on our Facebook page and YouTube channel.',
    ],
    image: L('about-nursery', 'Hi-Five nursery rows with saplings in the morning light'),
    values: [
      { title: 'Plan first', body: 'Good orchards start on paper: spacing, support and variety choice.' },
      { title: 'Plain talk', body: 'Honest guidance on what suits your land, and what does not.' },
      { title: 'Stay with the grower', body: 'Pruning and support continue long after planting day.' },
    ],
  },
  categories: [
    { id: 'apple', name: 'Apple', kind: 'plants', blurb: 'Gala and Delicious strains plus Granny Smith, on HD and UHD systems.', image: P('cat-apple', 'Red apples on a young HD tree') },
    { id: 'walnut', name: 'Walnut', kind: 'plants', blurb: 'Chandler and Franquette grafted plants for commercial blocks.', image: P('cat-walnut', 'Walnut branch with green husks') },
    { id: 'stone-and-exotic', name: 'Stone & other fruit', kind: 'plants', blurb: 'Cherry, plum, apricot, kiwi, persimmon and pomegranate.', image: P('cat-stone', 'Cherries on a branch') },
    { id: 'orchard-infrastructure', name: 'Orchard infrastructure', kind: 'infrastructure', blurb: 'Trellis, poles, posts, drip irrigation, weed mats and ties.', image: P('cat-infra', 'Trellis wires and posts in an orchard row') },
    { id: 'consultancy', name: 'Consultancy & training', kind: 'services', blurb: 'Orchard planning, pruning consultancy and ongoing grower support.', image: P('cat-consult', 'Pruning shears on an apple branch') },
  ],
  products: [
    plant(1, 'apple-gala', 'Apple · Gala (HD)', 'apple', 'Gala-group apple plants for high-density blocks.', ['HD / UHD systems', 'Budwood available']),
    plant(2, 'apple-red-delicious', 'Apple · Red Delicious (HD)', 'apple', 'Delicious-group apple plants for high-density blocks.', ['HD / UHD systems', 'Budwood available']),
    plant(3, 'apple-granny-smith', 'Apple · Granny Smith (HD)', 'apple', 'Granny Smith apple plants, a firm green apple for HD orchards.', ['HD systems']),
    plant(4, 'walnut-chandler', 'Walnut · Chandler', 'walnut', 'Chandler walnut plants for commercial orchards.', ['Grafted plants']),
    plant(5, 'walnut-franquette', 'Walnut · Franquette', 'walnut', 'Franquette walnut plants for commercial orchards.', ['Grafted plants']),
    plant(6, 'cherry', 'Cherry', 'stone-and-exotic', 'Cherry plants suited to modern training systems.', ['Ask for varieties']),
    plant(7, 'plum', 'Plum', 'stone-and-exotic', 'Plum plants for new and existing orchards.', ['Ask for varieties']),
    plant(8, 'apricot', 'Apricot', 'stone-and-exotic', 'Apricot plants for new and existing orchards.', ['Ask for varieties']),
    plant(9, 'kiwi', 'Kiwi', 'stone-and-exotic', 'Kiwi vines, trained on a pergola or T-bar support.', ['Needs sturdy support']),
    plant(10, 'persimmon', 'Persimmon', 'stone-and-exotic', 'Persimmon plants for diversified orchards.', ['Ask for varieties']),
    plant(11, 'pomegranate', 'Pomegranate', 'stone-and-exotic', 'Pomegranate plants for suitable sites.', ['Ask for varieties']),
    {
      id: 'trellis-system', name: 'Trellis system', categoryId: 'orchard-infrastructure',
      summary: 'Support structure for HD and UHD rows, supplied and planned with the block.',
      description: 'Trellis systems with G.I. poles and concrete posts, sized to your row layout. Share your block dimensions on WhatsApp for a plan and rate.',
      highlights: ['G.I. poles', 'Concrete posts'], image: P('infra-trellis', 'Trellis poles and wires along an orchard row', 'Trellis'),
      pricing: { mode: 'ask' }, availability: 'in-season', status: 'active', order: 12,
    },
    {
      id: 'drip-irrigation', name: 'Drip irrigation', categoryId: 'orchard-infrastructure',
      summary: 'Drip lines laid for efficient watering of every plant.',
      description: 'Drip irrigation sized to your block and water source, installed with weed-control mats and plant ties as a complete planting kit.',
      highlights: ['Weed-control mats', 'Plant ties'], image: P('infra-drip', 'Drip line beside a young tree with a weed mat', 'Drip + mat'),
      pricing: { mode: 'ask' }, availability: 'in-season', status: 'active', order: 13,
    },
    {
      id: 'orchard-consultancy', name: 'Orchard planning & pruning consultancy', categoryId: 'consultancy',
      summary: 'Expert planning before planting and pruning guidance afterwards.',
      description: 'Site planning, variety and rootstock selection, spacing, training and pruning support for commercial fruit growers. Turnkey establishment available.',
      highlights: ['Planning', 'Pruning', 'Ongoing support'], image: P('consultancy', 'Pruning shears on a trained apple branch', 'Consultancy'),
      pricing: { mode: 'ask' }, availability: 'in-season', status: 'active', order: 14,
      whatsappNote: 'Hello Hi-Five Agro, I would like to discuss orchard planning and consultancy.',
    },
  ],
  faq: [
    { id: 'hd-uhd', q: 'What is the difference between HD and UHD orchards?', a: 'Both plant trees closer together than traditional orchards, on supported rows. UHD packs trees tighter still. We help choose the system that fits your land, budget and crop.' },
    { id: 'prices', q: 'Where can I see plant rates?', a: 'Rates change with variety, grade and season, so we share them on WhatsApp and on our Facebook page. Tap “Ask on WhatsApp” on any product.' },
    { id: 'visit', q: 'Can I visit the nursery?', a: 'Yes. We are on Seelo-Dangerpora Link Road, Sopore. Please call ahead so someone can walk you through the plants.' },
    { id: 'turnkey', q: 'Do you set up the whole orchard?', a: 'Yes. We provide turnkey establishment: planning, plants, trellis, poles and posts, drip irrigation, weed mats and ties.' },
    { id: 'training', q: 'Do you offer pruning advice?', a: 'Yes. We offer pruning consultancy and publish pruning tutorials on our YouTube channel.' },
    { id: 'which-fruit', q: 'Which fruit plants do you grow?', a: 'Apple (Gala, Delicious, Granny Smith), walnut (Chandler, Franquette), cherry, kiwi, persimmon, plum, apricot and pomegranate.' },
  ],
  gallery: [
    'hero-orchard', 'journey-nursery', 'journey-trellis', 'journey-plant', 'journey-plan', 'about-nursery', 'journey-prune',
  ].map((id) => ({ image: L(id, `Hi-Five Agro Skills: ${id.replace(/-/g, ' ')}`) })),
};
