import type { Content, ImageRef } from './content';
import { CONTENT_SCHEMA_VERSION } from './content';

/** Image ids must exist in packages/image-pipeline/src/art.ts (or be replaced by real uploads). */
/** Intrinsic sizes of the client photographs in assets/photos (a test checks these against the files). */
export const PHOTO_SIZES = {
  'hero-orchard': [615, 365], 'apples-red': [366, 365], walnuts: [305, 283], cherries: [310, 283], 'kiwi-fruit': [300, 283], persimmons: [300, 283], plums: [281, 283],
  'nursery-plants': [435, 364], 'trellis-system': [300, 364], 'drip-irrigation': [311, 364], 'pruning-training': [466, 364], 'orchard-bloom': [511, 317], 'apples-on-tree': [504, 317],
  'walnut-branch': [368, 228], 'cherry-branch': [389, 228], 'kiwi-cluster': [392, 228], pears: [362, 228], 'trellis-posts': [372, 215], 'drip-sapling': [385, 215],
  'saplings-grow-bags': [391, 215], 'weed-mats': [362, 215], 'field-demonstration': [500, 241], 'orchard-rows': [461, 241],
} as const;
const I = (id: keyof typeof PHOTO_SIZES, alt: string, caption?: string): ImageRef => ({ id, alt, caption, width: PHOTO_SIZES[id][0], height: PHOTO_SIZES[id][1] });

const PLANT_NOTE = 'Rates, size grades and delivery window are shared on WhatsApp.';
const plant = (
  order: number, id: string, name: string, categoryId: string, summary: string, highlights: string[], image: ImageRef, status: 'active' | 'hidden' = 'active',
): Content['products'][number] => ({
  id, name, categoryId, summary, description: `${summary} ${PLANT_NOTE}`, highlights, image,
  pricing: { mode: 'ask' }, availability: 'pre-booking', status, order,
});
const kit = (order: number, id: string, name: string, summary: string, description: string, highlights: string[], image: ImageRef): Content['products'][number] => ({
  id, name, categoryId: 'orchard-infrastructure', summary, description, highlights, image, pricing: { mode: 'ask' }, availability: 'in-season', status: 'active', order,
});

export const defaultContent: Content = {
  schemaVersion: CONTENT_SCHEMA_VERSION,
  site: {
    name: 'Hi-Five Agro Skills', shortName: 'Hi-Five Agro',
    tagline: 'Nursery · Orchard Consultancy · Sustainable Farming',
    address: {
      street: 'Seelo - Dangerpora Link Road', locality: 'Seelo', city: 'Sopore, Baramulla',
      region: 'Jammu and Kashmir', postalCode: '193201', country: 'IN',
      // Approximate position for Sopore; confirm the exact pin with the business.
      lat: 34.3, lng: 74.467,
    },
    phones: ['+91 70063 02900', '+91 70068 29174', '+91 70061 60885'],
    whatsapp: '917006302900',
    hours: 'Call ahead for nursery visits',
    social: {
      facebook: 'https://www.facebook.com/search/top?q=Hi-Five%20Agro%20Skills',
      youtube: 'https://www.youtube.com/results?search_query=Hi-Five+Agro+Skills',
    },
    announcement: { enabled: true, text: 'Pre-booking is open for HD and UHD fruit plants. Ask for this season’s rates on WhatsApp.', href: '/shop' },
    seo: {
      titleSuffix: 'Hi-Five Agro Skills · Sopore',
      description: 'HD and UHD fruit plants, rootstocks and turnkey orchard establishment in Sopore, Kashmir. Apple, walnut, cherry, kiwi and more.',
      ogImage: 'hero-orchard',
    },
    theme: { primary: '#17542A', accent: '#85650F', cream: '#F4F1E6', ink: '#14231A' }, // derived from the logo
    pricingDisplay: 'fixed-where-set',
  },
  home: {
    hero: {
      eyebrow: 'Nursery · Orchard consultancy · Sopore',
      title: 'Plant the orchard your land was meant to carry.',
      lead: 'High-density and ultra-high-density fruit plants, rootstocks and complete orchard set-up, from planning to pruning, from one nursery in Sopore.',
      image: I('hero-orchard', 'A high-density apple orchard on trellis wires with snow-capped mountains behind', 'HD apple block'),
      primaryCta: { label: 'Browse plants', href: '/shop' },
      secondaryCta: { label: 'Plan my orchard', href: '/contact' },
      inset: I('nursery-plants', 'Rows of young fruit plants growing in the nursery'),
      chips: ['HD & UHD systems', 'Turnkey set-up'],
    },
    stats: [
      { value: '8', label: 'fruit crops in the nursery' },
      { value: 'HD + UHD', label: 'planting systems' },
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
      { title: 'Plan the block', body: 'We look at your land, aspect and goals, then choose varieties, rootstocks and spacing for an HD or UHD layout.', image: I('orchard-rows', 'Long rows of young trees under a support structure, planned for high density') },
      { title: 'Choose your plants', body: 'Pick from apple, walnut, cherry, kiwi, persimmon, plum, apricot and pomegranate, with budwood available for apples.', image: I('nursery-plants', 'Rows of young fruit plants growing in the nursery') },
      { title: 'Build the support', body: 'Trellis systems, G.I. poles, concrete posts and drip lines go in before the trees do.', image: I('trellis-posts', 'Concrete posts with trellis wires along a planted row') },
      { title: 'Plant and protect', body: 'Drip lines, weed-control mats and correct planting depth give every plant a clean start.', image: I('drip-sapling', 'A drip line watering a young sapling in dark soil') },
      { title: 'Train and prune', body: 'Pruning consultancy and ongoing support keep the canopy productive year after year.', image: I('pruning-training', 'A Hi-Five trainer demonstrating pruning to a group of growers in an orchard') },
    ],
    seasonal: {
      title: 'Pre-booking this season',
      lead: 'Popular HD plants to reserve early. Quantities are limited by nursery stock.',
      productIds: ['apple-gala', 'apple-red-delicious', 'walnut-chandler', 'cherry'],
    },
    fruit: {
      title: 'Our fruit', lead: 'Eight crops grown for modern orchards. Tap one to see plants and ask for rates.',
      items: [
        { name: 'Apple', href: '/category/apple', image: I('apples-red', 'Red apples on a branch') }, { name: 'Walnut', href: '/category/walnut', image: I('walnuts', 'Green walnut husks and a split walnut') },
        { name: 'Cherry', href: '/product/cherry', image: I('cherries', 'Dark red cherries among leaves') }, { name: 'Plum', href: '/product/plum', image: I('plums', 'Blue-purple plums on a branch') },
        { name: 'Kiwi', href: '/product/kiwi', image: I('kiwi-fruit', 'Kiwi fruit hanging among leaves') }, { name: 'Persimmon', href: '/product/persimmon', image: I('persimmons', 'Bright orange persimmons') },
        { name: 'Apricot', href: '/shop' }, { name: 'Pomegranate', href: '/shop' },
      ],
    },
    mosaic: {
      title: 'Life at the nursery', lead: 'From young saplings to trained orchards, a look at the work we do.',
      items: [
        { label: 'Orchard in bloom', href: '/gallery', image: I('orchard-bloom', 'An apple orchard in blossom with mountains behind') }, { label: 'Nursery plants', href: '/shop', image: I('saplings-grow-bags', 'Young saplings in black grow bags') },
        { label: 'Trellis systems', href: '/services#orchard-setup', image: I('trellis-system', 'A pole and wire trellis in an orchard') }, { label: 'Drip irrigation', href: '/product/drip-irrigation', image: I('drip-sapling', 'A drip line beside a young sapling') },
        { label: 'Grower training', href: '/services#consultancy', image: I('field-demonstration', 'A trainer showing pruning to growers') }, { label: 'Weed-control mats', href: '/product/weed-control-mats', image: I('weed-mats', 'Rolls of black weed-control mat') },
      ],
    },
    training: {
      eyebrow: 'Training & consultancy',
      title: 'Learn it in the orchard, not from a manual.',
      lead: 'Hands-on pruning and training demonstrations for growers, plus ongoing guidance as your block matures. Pruning tutorials are also shared on our YouTube channel.',
      image: I('field-demonstration', 'A trainer demonstrating pruning to a group of growers standing in an orchard'),
      points: ['Pruning and canopy training', 'Orchard planning before planting', 'Support after planting'],
      cta: { label: 'Ask about training', href: '/services' },
    },
    cta: { title: 'Ready to plant? Talk to the nursery.', lead: 'Tell us your land size and crop. We reply on WhatsApp with availability and rates.' },
    sections: [
      { key: 'hero', visible: true }, { key: 'stats', visible: true }, { key: 'featured', visible: true },
      { key: 'fruit', visible: true }, { key: 'why', visible: true }, { key: 'journey', visible: true }, { key: 'packages', visible: true }, { key: 'seasonal', visible: true },
      { key: 'mosaic', visible: true }, { key: 'training', visible: true },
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
    image: I('nursery-plants', 'Rows of young fruit plants growing in the Hi-Five nursery'),
    values: [
      { title: 'Plan first', body: 'Good orchards start on paper: spacing, support and variety choice.' },
      { title: 'Plain talk', body: 'Honest guidance on what suits your land, and what does not.' },
      { title: 'Stay with the grower', body: 'Pruning and support continue long after planting day.' },
    ],
  },
  services: [
    { id: 'plants', title: 'Plants & rootstocks', summary: 'High-density and ultra-high-density fruit plants and apple budwood, grown for modern orchards.', points: ['Apple: Gala, Delicious, Granny Smith', 'Walnut: Chandler, Franquette', 'Cherry, kiwi, persimmon, plum, apricot, pomegranate'], image: I('saplings-grow-bags', 'Young fruit saplings growing in black grow bags') },
    { id: 'orchard-setup', title: 'Turnkey orchard establishment', summary: 'Complete set-up of a modern orchard, from layout to the last plant tie.', points: ['Trellis systems', 'G.I. poles and concrete posts', 'Drip irrigation', 'Weed-control mats and plant ties'], image: I('trellis-system', 'A trellis system of poles and wires standing in an orchard with mountains behind') },
    { id: 'consultancy', title: 'Training & consultancy', summary: 'Expert planning, pruning guidance and ongoing support for commercial fruit growers.', points: ['Orchard planning', 'Pruning consultancy', 'Field demonstrations', 'Ongoing grower support'], image: I('pruning-training', 'A Hi-Five trainer demonstrating pruning to growers') },
  ],
  packages: [
    { id: 'plants-only', title: 'Plants only', tag: 'Start here', summary: 'Choose your varieties and collect plants from the nursery.', points: ['HD and UHD fruit plants', 'Apple budwood on request', 'Planting-time guidance'], featured: false },
    { id: 'plants-setup', title: 'Plants + set-up', tag: 'Most chosen', summary: 'Plants together with the structure they need to thrive.', points: ['Plants and rootstocks', 'Trellis, G.I. poles and posts', 'Drip irrigation and weed mats', 'Plant ties'], featured: true },
    { id: 'turnkey', title: 'Full turnkey orchard', tag: 'We do it all', summary: 'Planning to planting, with support as the block matures.', points: ['Site and variety planning', 'Complete orchard set-up', 'Pruning consultancy', 'Ongoing grower support'], featured: false },
  ],
  categories: [
    { id: 'apple', name: 'Apple', kind: 'plants', blurb: 'Gala and Delicious strains plus Granny Smith, on HD and UHD systems.', image: I('apples-on-tree', 'Red apples ripening on a tree') },
    { id: 'walnut', name: 'Walnut', kind: 'plants', blurb: 'Chandler and Franquette grafted plants for commercial blocks.', image: I('walnut-branch', 'Green walnut husks with one split open on a branch') },
    { id: 'stone-and-exotic', name: 'Stone & other fruit', kind: 'plants', blurb: 'Cherry, plum, apricot, kiwi, persimmon and pomegranate.', image: I('cherry-branch', 'Dark red cherries hanging from a branch') },
    { id: 'orchard-infrastructure', name: 'Orchard infrastructure', kind: 'infrastructure', blurb: 'Trellis, poles, posts, drip irrigation, weed mats and ties.', image: I('trellis-posts', 'Concrete posts and wires along rows of young trees') },
    { id: 'consultancy', name: 'Consultancy & training', kind: 'services', blurb: 'Orchard planning, pruning consultancy and ongoing grower support.', image: I('field-demonstration', 'A trainer teaching pruning to growers in an orchard') },
  ],
  products: [
    plant(1, 'apple-gala', 'Apple · Gala (HD)', 'apple', 'Gala-group apple plants for high-density blocks.', ['HD / UHD systems', 'Budwood available'], I('apples-red', 'Red apples on a branch', 'Apple')),
    plant(2, 'apple-red-delicious', 'Apple · Red Delicious (HD)', 'apple', 'Delicious-group apple plants for high-density blocks.', ['HD / UHD systems', 'Budwood available'], I('apples-on-tree', 'Red apples ripening on a tree', 'Apple')),
    plant(3, 'apple-granny-smith', 'Apple · Granny Smith (HD)', 'apple', 'Granny Smith apple plants, a firm green apple for HD orchards.', ['HD systems'], I('orchard-bloom', 'An apple orchard in full blossom on trellis rows', 'Apple blocks')),
    plant(4, 'walnut-chandler', 'Walnut · Chandler', 'walnut', 'Chandler walnut plants for commercial orchards.', ['Grafted plants'], I('walnuts', 'Green walnut husks and a split walnut among leaves', 'Walnut')),
    plant(5, 'walnut-franquette', 'Walnut · Franquette', 'walnut', 'Franquette walnut plants for commercial orchards.', ['Grafted plants'], I('walnut-branch', 'Walnuts in green husks on a branch', 'Walnut')),
    plant(6, 'cherry', 'Cherry', 'stone-and-exotic', 'Cherry plants suited to modern training systems.', ['Ask for varieties'], I('cherries', 'A cluster of dark red cherries among leaves', 'Cherry')),
    plant(7, 'plum', 'Plum', 'stone-and-exotic', 'Plum plants for new and existing orchards.', ['Ask for varieties'], I('plums', 'Blue-purple plums hanging on a branch', 'Plum')),
    plant(8, 'apricot', 'Apricot', 'stone-and-exotic', 'Apricot plants for new and existing orchards.', ['Ask for varieties'], I('nursery-plants', 'Rows of young fruit plants in the nursery'), 'hidden'), // hidden until a photo is supplied
    plant(9, 'kiwi', 'Kiwi', 'stone-and-exotic', 'Kiwi vines, trained on a pergola or T-bar support.', ['Needs sturdy support'], I('kiwi-fruit', 'Brown kiwi fruit hanging among green leaves', 'Kiwi')),
    plant(10, 'persimmon', 'Persimmon', 'stone-and-exotic', 'Persimmon plants for diversified orchards.', ['Ask for varieties'], I('persimmons', 'Bright orange persimmons on a branch', 'Persimmon')),
    plant(11, 'pomegranate', 'Pomegranate', 'stone-and-exotic', 'Pomegranate plants for suitable sites.', ['Ask for varieties'], I('nursery-plants', 'Rows of young fruit plants in the nursery'), 'hidden'), // hidden until a photo is supplied
    kit(12, 'trellis-system', 'Trellis system', 'Support structure for HD and UHD rows, supplied and planned with the block.', 'Trellis systems with G.I. poles and concrete posts, sized to your row layout. Share your block dimensions on WhatsApp for a plan and rate.', ['G.I. poles', 'Concrete posts'], I('trellis-system', 'A pole and wire trellis in an orchard with mountains behind', 'Trellis')),
    kit(13, 'gi-poles-posts', 'G.I. poles & concrete posts', 'Strong end and line posts for trellis rows.', 'Galvanised-iron poles and concrete posts for HD and UHD trellis lines. Tell us row length and spacing and we will quote the count.', ['G.I. poles', 'Concrete posts'], I('trellis-posts', 'Concrete posts with trellis wires along young tree rows', 'Posts')),
    kit(14, 'drip-irrigation', 'Drip irrigation', 'Drip lines laid for efficient watering of every plant.', 'Drip irrigation sized to your block and water source, installed with weed-control mats and plant ties as a complete planting kit.', ['Efficient watering', 'Planting kit'], I('drip-irrigation', 'A black drip line watering a young seedling', 'Drip')),
    kit(15, 'weed-control-mats', 'Weed-control mats', 'Mats that keep the planting strip clean and the soil moist.', 'Black woven weed-control mat in rolls, laid along planting rows. Ask for roll sizes and rates on WhatsApp.', ['Fewer weeds', 'Moisture retention'], I('weed-mats', 'Rolls of black woven weed-control mat', 'Weed mat')),
    {
      id: 'orchard-consultancy', name: 'Orchard planning & pruning consultancy', categoryId: 'consultancy',
      summary: 'Expert planning before planting and pruning guidance afterwards.',
      description: 'Site planning, variety and rootstock selection, spacing, training and pruning support for commercial fruit growers. Turnkey establishment available.',
      highlights: ['Planning', 'Pruning', 'Ongoing support'], image: I('pruning-training', 'A Hi-Five trainer showing pruning to a group of growers', 'Consultancy'),
      pricing: { mode: 'ask' }, availability: 'in-season', status: 'active', order: 16,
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
    { id: 'how-many', q: 'How many plants do I need for my land?', a: 'It depends on the spacing of your system. Use the plant calculator to get an estimate, then confirm the plan with us.' },
  ],
  gallery: (['orchard-bloom', 'orchard-rows', 'nursery-plants', 'trellis-system', 'saplings-grow-bags', 'field-demonstration', 'pruning-training', 'drip-sapling', 'weed-mats', 'apples-on-tree', 'walnut-branch', 'cherry-branch', 'kiwi-cluster', 'pears', 'hero-orchard'] as const).map((id) => ({
    image: I(id, ({
      'orchard-bloom': 'An apple orchard in blossom with snow-capped mountains behind', 'orchard-rows': 'Long rows of young trees under a support structure', 'nursery-plants': 'Rows of young fruit plants in the nursery',
      'trellis-system': 'A trellis of poles and wires in an orchard', 'saplings-grow-bags': 'Young saplings growing in black grow bags', 'field-demonstration': 'A trainer demonstrating pruning to growers',
      'pruning-training': 'Growers watching a pruning demonstration in an orchard', 'drip-sapling': 'A drip line beside a young sapling', 'weed-mats': 'Rolls of black weed-control mat',
      'apples-on-tree': 'Red apples ripening on the tree', 'walnut-branch': 'Walnuts in green husks on a branch', 'cherry-branch': 'Dark red cherries on a branch', 'kiwi-cluster': 'A cluster of kiwi fruit on a branch',
      pears: 'Two ripe pears on a branch', 'hero-orchard': 'A high-density apple orchard with mountains behind',
    } as Record<string, string>)[id]!),
    tag: ({ 'orchard-bloom': 'orchard', 'orchard-rows': 'orchard', 'nursery-plants': 'nursery', 'trellis-system': 'equipment', 'saplings-grow-bags': 'nursery', 'field-demonstration': 'training', 'pruning-training': 'training', 'drip-sapling': 'equipment', 'weed-mats': 'equipment', 'apples-on-tree': 'fruit', 'walnut-branch': 'fruit', 'cherry-branch': 'fruit', 'kiwi-cluster': 'fruit', pears: 'fruit', 'hero-orchard': 'orchard' } as const)[id],
  })),
};
