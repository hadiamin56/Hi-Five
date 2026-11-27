/** Seeded procedural scenes (stand-ins until real photographs are uploaded through the admin). */
export type Orientation = 'landscape' | 'portrait';
export interface ArtSpec { id: string; o: Orientation; scene: Scene; seed: number }
type Scene =
  | { t: 'orchard'; sky: string; sun: string; blush?: number }
  | { t: 'nursery' } | { t: 'trellis' } | { t: 'sapling' } | { t: 'prune' } | { t: 'plan' }
  | { t: 'fruit'; fruit: Fruit; bg: string };
type Fruit = 'gala' | 'delicious' | 'granny' | 'walnut' | 'cherry' | 'plum' | 'apricot' | 'kiwi' | 'persimmon' | 'pomegranate';

export const SIZE = { landscape: [1600, 1000], portrait: [1000, 1250] } as const;

const rng = (seed: number) => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const f = (n: number) => n.toFixed(1);

const GREENS = ['#2E6B3A', '#3C7F45', '#4F9150', '#245A33', '#5FA05A'];

function leaf(x: number, y: number, len: number, ang: number, fill: string): string {
  const w = len * 0.36;
  return `<g transform="translate(${f(x)} ${f(y)}) rotate(${f(ang)})"><path d="M0 0 C ${f(len * 0.25)} ${f(-w)}, ${f(len * 0.75)} ${f(-w)}, ${f(len)} 0 C ${f(len * 0.75)} ${f(w)}, ${f(len * 0.25)} ${f(w)}, 0 0Z" fill="${fill}"/><path d="M0 0 L ${f(len * 0.95)} 0" stroke="#ffffff30" stroke-width="2"/></g>`;
}

function fruitSvg(k: Fruit, x: number, y: number, r: number, R: () => number): string {
  const id = `g${Math.floor(R() * 1e9)}`;
  const grad = (a: string, b: string) => `<radialGradient id="${id}" cx="35%" cy="30%" r="75%"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></radialGradient>`;
  const shadow = `<ellipse cx="${f(x + r * 0.15)}" cy="${f(y + r * 1.05)}" rx="${f(r * 0.9)}" ry="${f(r * 0.18)}" fill="#0000001f"/>`;
  const hi = `<ellipse cx="${f(x - r * 0.35)}" cy="${f(y - r * 0.4)}" rx="${f(r * 0.22)}" ry="${f(r * 0.14)}" fill="#ffffff55" transform="rotate(-35 ${f(x - r * 0.35)} ${f(y - r * 0.4)})"/>`;
  const stem = `<path d="M${f(x)} ${f(y - r * 0.85)} q ${f(r * 0.1)} ${f(-r * 0.35)} ${f(r * 0.25)} ${f(-r * 0.5)}" stroke="#4a3622" stroke-width="${f(r * 0.07)}" fill="none" stroke-linecap="round"/>`;
  switch (k) {
    case 'gala': case 'delicious': case 'granny': {
      const [a, b] = k === 'gala' ? ['#E8553F', '#9E1F22'] : k === 'delicious' ? ['#B8242C', '#5E0E18'] : ['#B9D86B', '#6E9B2F'];
      const streak = k === 'gala' ? `<ellipse cx="${f(x + r * 0.25)}" cy="${f(y + r * 0.2)}" rx="${f(r * 0.55)}" ry="${f(r * 0.7)}" fill="#F4A15A44"/>` : '';
      return `<defs>${grad(a, b)}</defs>${shadow}<path d="M${f(x)} ${f(y - r * 0.8)} C ${f(x + r * 0.5)} ${f(y - r * 1.15)}, ${f(x + r * 1.15)} ${f(y - r * 0.4)}, ${f(x + r * 0.95)} ${f(y + r * 0.3)} C ${f(x + r * 0.75)} ${f(y + r * 1.0)}, ${f(x + r * 0.3)} ${f(y + r * 1.05)}, ${f(x)} ${f(y + r * 0.95)} C ${f(x - r * 0.3)} ${f(y + r * 1.05)}, ${f(x - r * 0.75)} ${f(y + r * 1.0)}, ${f(x - r * 0.95)} ${f(y + r * 0.3)} C ${f(x - r * 1.15)} ${f(y - r * 0.4)}, ${f(x - r * 0.5)} ${f(y - r * 1.15)}, ${f(x)} ${f(y - r * 0.8)}Z" fill="url(#${id})"/>${streak}${hi}${stem}`;
    }
    case 'cherry': return `<defs>${grad('#D63248', '#6B0F22')}</defs>${shadow}<path d="M${f(x)} ${f(y - r)} q ${f(r * 0.1)} ${f(-r * 1.2)} ${f(r * 0.5)} ${f(-r * 1.7)}" stroke="#5a7a3a" stroke-width="${f(r * 0.09)}" fill="none"/><circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" fill="url(#${id})"/>${hi}`;
    case 'plum': return `<defs>${grad('#8C4F9E', '#3A1950')}</defs>${shadow}<ellipse cx="${f(x)}" cy="${f(y)}" rx="${f(r * 0.9)}" ry="${f(r)}" fill="url(#${id})"/><ellipse cx="${f(x)}" cy="${f(y)}" rx="${f(r * 0.9)}" ry="${f(r)}" fill="#ffffff14"/><path d="M${f(x)} ${f(y - r)} V ${f(y + r * 0.7)}" stroke="#2a0e3a55" stroke-width="2"/>${hi}${stem}`;
    case 'apricot': return `<defs>${grad('#F7B24A', '#D8702A')}</defs>${shadow}<circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" fill="url(#${id})"/><path d="M${f(x)} ${f(y - r * 0.9)} C ${f(x + r * 0.5)} ${f(y - r * 0.2)}, ${f(x + r * 0.5)} ${f(y + r * 0.5)}, ${f(x)} ${f(y + r * 0.9)}" stroke="#B5501E66" stroke-width="2" fill="none"/><circle cx="${f(x + r * 0.45)}" cy="${f(y + r * 0.1)}" r="${f(r * 0.4)}" fill="#E0572B33"/>${hi}${stem}`;
    case 'persimmon': return `<defs>${grad('#FF9A3D', '#D9541A')}</defs>${shadow}<ellipse cx="${f(x)}" cy="${f(y)}" rx="${f(r * 1.05)}" ry="${f(r * 0.88)}" fill="url(#${id})"/><path d="M${f(x - r * 0.55)} ${f(y - r * 0.75)} l ${f(r * 0.55)} ${f(r * 0.2)} l ${f(r * 0.55)} ${f(-r * 0.2)} l ${f(-r * 0.3)} ${f(r * 0.35)} l ${f(-r * 0.25)} ${f(-r * 0.1)} l ${f(-r * 0.25)} ${f(r * 0.1)}Z" fill="#5E8A3A"/>${hi}`;
    case 'pomegranate': return `<defs>${grad('#D8483A', '#7A1418')}</defs>${shadow}<circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" fill="url(#${id})"/><path d="M${f(x - r * 0.35)} ${f(y - r * 0.92)} l ${f(r * 0.15)} ${f(-r * 0.3)} l ${f(r * 0.2)} ${f(r * 0.2)} l ${f(r * 0.2)} ${f(-r * 0.2)} l ${f(r * 0.15)} ${f(r * 0.3)}Z" fill="#9E2A22"/>${hi}`;
    case 'kiwi': return `<defs>${grad('#B58A5A', '#6E4B2C')}</defs>${shadow}<ellipse cx="${f(x)}" cy="${f(y)}" rx="${f(r * 1.05)}" ry="${f(r * 0.82)}" fill="url(#${id})"/><ellipse cx="${f(x)}" cy="${f(y)}" rx="${f(r * 1.05)}" ry="${f(r * 0.82)}" fill="url(#fz)" opacity=".35"/>`;
    case 'walnut': return `<defs>${grad('#8DB75A', '#4F7A2E')}</defs>${shadow}<circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" fill="url(#${id})"/><circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" fill="url(#fz)" opacity=".25"/>${hi}`;
  }
}

function kiwiHalf(x: number, y: number, r: number): string {
  const seeds = Array.from({ length: 18 }, (_, i) => { const a = (i / 18) * Math.PI * 2; return `<ellipse cx="${f(x + Math.cos(a) * r * 0.42)}" cy="${f(y + Math.sin(a) * r * 0.32)}" rx="${f(r * 0.04)}" ry="${f(r * 0.08)}" fill="#1d1d14" transform="rotate(${f((a * 180) / Math.PI + 90)} ${f(x + Math.cos(a) * r * 0.42)} ${f(y + Math.sin(a) * r * 0.32)})"/>`; }).join('');
  return `<ellipse cx="${f(x)}" cy="${f(y)}" rx="${f(r * 1.05)}" ry="${f(r * 0.82)}" fill="#6B4A2C"/><ellipse cx="${f(x)}" cy="${f(y)}" rx="${f(r * 0.95)}" ry="${f(r * 0.72)}" fill="#8BBE3B"/><ellipse cx="${f(x)}" cy="${f(y)}" rx="${f(r * 0.3)}" ry="${f(r * 0.22)}" fill="#F1F2C0"/>${seeds}`;
}

const defsCommon = (w: number, h: number) => `<defs>
<filter id="grain" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="3"/><feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 .16 0"/></filter>
<filter id="blur30"><feGaussianBlur stdDeviation="30"/></filter><filter id="blur8"><feGaussianBlur stdDeviation="6"/></filter>
<filter id="fzf"><feTurbulence type="fractalNoise" baseFrequency=".6" numOctaves="2"/><feColorMatrix values="0 0 0 0 .3  0 0 0 0 .2  0 0 0 0 .1  0 0 0 1.2 -.1"/></filter>
<pattern id="fz" width="${w}" height="${h}" patternUnits="userSpaceOnUse"><rect width="${w}" height="${h}" filter="url(#fzf)"/></pattern>
<linearGradient id="vig" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity=".0"/><stop offset="1" stop-color="#0a1a10" stop-opacity=".28"/></linearGradient></defs>`;

function tree(x: number, baseY: number, s: number, R: () => number, fruitCol?: string, bare = false): string {
  const trunk = `<rect x="${f(x - s * 0.03)}" y="${f(baseY - s * 0.55)}" width="${f(s * 0.06)}" height="${f(s * 0.55)}" fill="#4a3a2a"/>`;
  if (bare) return trunk + `<path d="M${f(x)} ${f(baseY - s * 0.5)} l ${f(-s * 0.2)} ${f(-s * 0.35)} M${f(x)} ${f(baseY - s * 0.4)} l ${f(s * 0.22)} ${f(-s * 0.4)}" stroke="#4a3a2a" stroke-width="${f(s * 0.03)}"/>`;
  let blobs = '';
  for (let i = 0; i < 9; i++) {
    const bx = x + (R() - 0.5) * s * 0.55, by = baseY - s * (0.55 + R() * 0.55), br = s * (0.14 + R() * 0.1);
    blobs += `<circle cx="${f(bx)}" cy="${f(by)}" r="${f(br)}" fill="${GREENS[Math.floor(R() * GREENS.length)]}"/>`;
    if (fruitCol && R() > 0.45) blobs += `<circle cx="${f(bx + br * 0.3)}" cy="${f(by + br * 0.3)}" r="${f(Math.max(2, s * 0.025))}" fill="${fruitCol}"/>`;
  }
  return trunk + blobs;
}

function orchard(w: number, h: number, sc: Extract<Scene, { t: 'orchard' }>, R: () => number): string {
  const hz = h * 0.42;
  let s = `<rect width="${w}" height="${h}" fill="url(#sky)"/><defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${sc.sky}"/><stop offset="1" stop-color="#F7E9CF"/></linearGradient></defs>`;
  s += `<circle cx="${w * 0.78}" cy="${hz * 0.55}" r="${w * 0.07}" fill="${sc.sun}" opacity=".85" filter="url(#blur8)"/>`;
  // Pir Panjal-style ridgelines
  const ridge = (y: number, amp: number, col: string) => { let d = `M0 ${y}`; for (let i = 0; i <= 12; i++) d += ` L ${f((i / 12) * w)} ${f(y - R() * amp)}`; return `<path d="${d} L ${w} ${hz + 4} L 0 ${hz + 4}Z" fill="${col}"/>`; };
  s += ridge(hz - h * 0.1, h * 0.12, '#B8C7C2') + ridge(hz - h * 0.03, h * 0.08, '#8FA89B');
  s += `<rect y="${hz}" width="${w}" height="${h - hz}" fill="#6B9A4B"/><rect y="${hz}" width="${w}" height="${h * 0.05}" fill="#7DAA57"/>`;
  // perspective rows converging to a vanishing point
  const vx = w * 0.5;
  const rows = 7;
  for (let r = 0; r < rows; r++) {
    const t = (r - (rows - 1) / 2) / ((rows - 1) / 2);
    const xb = vx + t * w * 0.95;
    s += `<path d="M${f(vx + t * 6)} ${f(hz)} L ${f(xb)} ${h}" stroke="#4E7A38" stroke-width="${f(14 + Math.abs(t) * 10)}" opacity=".35"/>`;
  }
  for (let d = 14; d >= 0; d--) {
    const depth = d / 14; // 0 near, 1 far
    const y = hz + (h - hz) * Math.pow(1 - depth, 1.8) + 6;
    const size = 40 + (1 - depth) * (h * 0.55);
    for (let r = 0; r < rows; r++) {
      const t = (r - (rows - 1) / 2) / ((rows - 1) / 2);
      const x = vx + t * w * 0.95 * Math.pow(1 - depth, 1.4) * 0.92 + t * 6;
      if (r % 1 === 0 && (r === 2 || r === 4 || Math.abs(t) < 0.9)) if (r % 2 === 1 || d % 2 === 0) s += tree(x, y, size * 0.55, R, d < 8 ? '#C9362B' : undefined);
    }
  }
  if (sc.blush) s += `<rect width="${w}" height="${h}" fill="#F2A65A" opacity="${sc.blush}"/>`;
  return s;
}

function trellis(w: number, h: number, R: () => number): string {
  let s = `<rect width="${w}" height="${h}" fill="#CFE0D2"/><rect y="${h * 0.38}" width="${w}" height="${h * 0.62}" fill="#7BA55A"/><rect y="${h * 0.34}" width="${w}" height="${h * 0.06}" fill="#9DBE86"/>`;
  const posts = 6;
  for (let i = 0; i < posts; i++) {
    const t = i / (posts - 1), x = w * (0.1 + t * 0.8), top = h * (0.12 + (1 - Math.abs(t - 0.5) * 0.25) * 0.05), bot = h * (0.62 + Math.abs(t - 0.5) * 0.3);
    s += `<rect x="${f(x - 9)}" y="${f(top)}" width="18" height="${f(bot - top)}" fill="${i % 2 ? '#9AA3A6' : '#C8C5BC'}"/><rect x="${f(x - 9)}" y="${f(top)}" width="5" height="${f(bot - top)}" fill="#ffffff55"/>`;
  }
  for (let wire = 0; wire < 4; wire++) { const y = h * (0.2 + wire * 0.13); s += `<path d="M${w * 0.1} ${f(y)} Q ${w * 0.5} ${f(y + 10)} ${w * 0.9} ${f(y + 2)}" stroke="#2c3236" stroke-width="3" fill="none"/>`; }
  for (let i = 0; i < 14; i++) s += leaf(w * (0.1 + R() * 0.8), h * (0.22 + R() * 0.4), 60 + R() * 60, R() * 360, GREENS[i % 5]!);
  return s;
}

function sapling(w: number, h: number, R: () => number): string {
  let s = `<rect width="${w}" height="${h}" fill="#DCE8D8"/><rect y="${h * 0.62}" width="${w}" height="${h * 0.38}" fill="#6E5236"/>`;
  s += `<path d="M0 ${h * 0.62} h ${w}" stroke="#4d3822" stroke-width="6"/>`;
  s += `<rect x="${w * 0.22}" y="${h * 0.6}" width="${w * 0.56}" height="${h * 0.045}" fill="#17201a" rx="4"/>`; // weed mat
  s += `<path d="M0 ${h * 0.72} H ${w}" stroke="#1d2a24" stroke-width="10"/>${[0.15, 0.4, 0.62, 0.85].map((x) => `<circle cx="${w * x}" cy="${h * 0.72}" r="8" fill="#5aa0d0"/>`).join('')}`; // drip line
  s += `<rect x="${w * 0.69}" y="${h * 0.22}" width="10" height="${h * 0.4}" fill="#B9B3A5"/>`; // stake
  s += `<path d="M${w * 0.5} ${h * 0.6} C ${w * 0.5} ${h * 0.45}, ${w * 0.52} ${h * 0.35}, ${w * 0.5} ${h * 0.2}" stroke="#5b4630" stroke-width="12" fill="none" stroke-linecap="round"/><path d="M${w * 0.5} ${h * 0.35} Q ${w * 0.6} ${h * 0.35} ${w * 0.7} ${h * 0.33}" stroke="#E0B84A" stroke-width="5" fill="none"/>`;
  for (let i = 0; i < 12; i++) s += leaf(w * 0.5, h * (0.22 + R() * 0.3), 70 + R() * 50, (i % 2 ? -1 : 1) * (20 + R() * 110) + (i % 2 ? 180 : 0), GREENS[i % 5]!);
  return s;
}

function nursery(w: number, h: number, R: () => number): string {
  let s = `<rect width="${w}" height="${h}" fill="#E5EDDB"/><rect y="${h * 0.3}" width="${w}" height="${h * 0.7}" fill="#8A6F4C"/>`;
  s += `<rect y="${h * 0.12}" width="${w}" height="${h * 0.2}" fill="#3F7A4A"/><rect y="${h * 0.12}" width="${w}" height="${h * 0.02}" fill="#2B5A35"/>`;
  for (let row = 0; row < 5; row++) {
    const y = h * (0.42 + row * 0.12), sc = 0.7 + row * 0.18;
    for (let i = 0; i < 9 - row; i++) {
      const x = w * ((i + 0.5) / (9 - row)), pot = 38 * sc;
      s += `<path d="M${f(x - pot)} ${f(y)} h ${f(pot * 2)} l ${f(-pot * 0.2)} ${f(pot * 1.4)} h ${f(-pot * 1.6)}Z" fill="#2C2C2A"/>`;
      s += `<path d="M${f(x)} ${f(y)} V ${f(y - 110 * sc)}" stroke="#5b4630" stroke-width="${f(5 * sc)}"/>`;
      for (let l = 0; l < 6; l++) s += leaf(x, y - (20 + R() * 90) * sc, (28 + R() * 22) * sc, (l % 2 ? 1 : -1) * (30 + R() * 80) + (l % 2 ? 180 : 0), GREENS[l % 5]!);
    }
  }
  return s;
}

function prune(w: number, h: number, R: () => number): string {
  let s = `<rect width="${w}" height="${h}" fill="#DDE8D4"/><circle cx="${w * 0.25}" cy="${h * 0.25}" r="${w * 0.2}" fill="#F7E9CF" filter="url(#blur30)"/>`;
  s += `<path d="M0 ${h * 0.78} C ${w * 0.3} ${h * 0.6}, ${w * 0.6} ${h * 0.7}, ${w} ${h * 0.42}" stroke="#5b4630" stroke-width="${h * 0.04}" fill="none" stroke-linecap="round"/>`;
  s += `<path d="M${w * 0.55} ${h * 0.64} C ${w * 0.6} ${h * 0.5}, ${w * 0.66} ${h * 0.4}, ${w * 0.72} ${h * 0.25}" stroke="#6a5238" stroke-width="${h * 0.018}" fill="none" stroke-linecap="round"/>`;
  for (let i = 0; i < 14; i++) s += leaf(w * (0.2 + R() * 0.7), h * (0.3 + R() * 0.4), 70 + R() * 50, R() * 360, GREENS[i % 5]!);
  s += fruitSvg('gala', w * 0.38, h * 0.62, 56, R);
  const cx = w * 0.62, cy = h * 0.5; // secateurs
  s += `<g transform="rotate(-28 ${cx} ${cy})"><path d="M${cx - 190} ${cy + 6} C ${cx - 130} ${cy - 40}, ${cx - 40} ${cy - 20}, ${cx + 40} ${cy + 4} L ${cx + 40} ${cy + 26} C ${cx - 40} ${cy + 18}, ${cx - 130} ${cy + 20}, ${cx - 190} ${cy + 6}Z" fill="#B7BCC0"/><path d="M${cx - 190} ${cy + 6} L ${cx - 30} ${cy + 30} L ${cx + 120} ${cy + 140} L ${cx + 85} ${cy + 160} Z" fill="#B33A2C"/><path d="M${cx + 40} ${cy + 4} L ${cx + 190} ${cy - 90} L ${cx + 215} ${cy - 62} L ${cx + 60} ${cy + 26}Z" fill="#B33A2C"/><circle cx="${cx + 38}" cy="${cy + 15}" r="12" fill="#2c3236"/></g>`;
  return s;
}

function plan(w: number, h: number, R: () => number): string {
  let s = `<rect width="${w}" height="${h}" fill="#EFE7D2"/>`;
  for (let i = 0; i < 28; i++) s += `<path d="M0 ${i * 40} H ${w}" stroke="#C9BF9F" stroke-width="1"/><path d="M${i * 60} 0 V ${h}" stroke="#C9BF9F" stroke-width="1"/>`;
  s += `<path d="M120 780 L 420 220 L 1180 160 L 1480 700 L 800 880Z" fill="#9CC17E" stroke="#2F6B3C" stroke-width="5" stroke-dasharray="14 10"/>`;
  for (let r = 0; r < 7; r++) for (let c = 0; c < 18; c++) { const t = r / 6, u = c / 17; const x = 420 + (1180 - 420) * u + (120 - 420) * t * (1 - u) + (800 - 120) * 0, y = 200 + t * 600 - u * 40; s += `<circle cx="${f(x - t * 140 + u * 250)}" cy="${f(y)}" r="9" fill="#2F6B3C" opacity=".85"/>`; }
  s += `<path d="M1180 140 l 120 -40 M1180 140 l 40 90" stroke="#B8322A" stroke-width="5"/><circle cx="1300" cy="100" r="22" fill="#B8322A"/>`;
  return s + `<g fill="#14231A" font-family="sans-serif" font-size="26"><text x="140" y="900">N ↑  rows · spacing · support</text></g>`;
}

function fruitScene(w: number, h: number, sc: Extract<Scene, { t: 'fruit' }>, R: () => number): string {
  let s = `<rect width="${w}" height="${h}" fill="${sc.bg}"/>`;
  for (let i = 0; i < 9; i++) s += `<circle cx="${R() * w}" cy="${R() * h}" r="${60 + R() * 140}" fill="${i % 2 ? '#FFFFFF' : '#6BA06A'}" opacity=".35" filter="url(#blur30)"/>`;
  s += `<path d="M${-40} ${h * 0.1} C ${w * 0.35} ${h * 0.2}, ${w * 0.6} ${h * 0.05}, ${w + 40} ${h * 0.3}" stroke="#4d3a28" stroke-width="${h * 0.026}" fill="none" stroke-linecap="round"/>`;
  const n = 14;
  for (let i = 0; i < n; i++) s += leaf(w * (0.05 + R() * 0.9), h * (0.08 + R() * 0.7), 110 + R() * 120, 40 + R() * 100 + (R() > 0.5 ? 180 : 0), GREENS[i % 5]!);
  const cluster: [number, number, number][] = [[0.34, 0.5, 0.15], [0.62, 0.42, 0.14], [0.5, 0.68, 0.16], [0.26, 0.74, 0.1], [0.74, 0.7, 0.11]];
  const cherry = sc.fruit === 'cherry';
  for (const [cx, cy, cr] of cluster) {
    const r = cr * Math.min(w, h) * (cherry ? 0.5 : 1);
    if (cherry) { s += fruitSvg('cherry', w * cx - r * 1.1, h * cy, r, R) + fruitSvg('cherry', w * cx + r * 1.1, h * cy + r * 0.3, r, R); } else s += fruitSvg(sc.fruit, w * cx, h * cy, r, R);
  }
  if (sc.fruit === 'kiwi') s += kiwiHalf(w * 0.5, h * 0.9, 120);
  return s;
}

export function renderArt(spec: ArtSpec): string {
  const [w, h] = SIZE[spec.o];
  const R = rng(spec.seed);
  const sc = spec.scene;
  const body = sc.t === 'orchard' ? orchard(w, h, sc, R) : sc.t === 'nursery' ? nursery(w, h, R) : sc.t === 'trellis' ? trellis(w, h, R)
    : sc.t === 'sapling' ? sapling(w, h, R) : sc.t === 'prune' ? prune(w, h, R) : sc.t === 'plan' ? plan(w, h, R) : fruitScene(w, h, sc, R);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">${defsCommon(w, h)}${body}<rect width="${w}" height="${h}" fill="url(#vig)"/><rect width="${w}" height="${h}" filter="url(#grain)"/></svg>`;
}

const fr = (id: string, fruit: Fruit, bg: string, seed: number, o: Orientation = 'portrait'): ArtSpec => ({ id, o, seed, scene: { t: 'fruit', fruit, bg } });

export const ART: ArtSpec[] = [
  { id: 'hero-orchard', o: 'landscape', seed: 11, scene: { t: 'orchard', sky: '#9CC4DA', sun: '#FFF1C2' } },
  { id: 'about-nursery', o: 'landscape', seed: 5, scene: { t: 'orchard', sky: '#C9DDE0', sun: '#FFE9B0', blush: 0.1 } },
  { id: 'journey-plan', o: 'landscape', seed: 2, scene: { t: 'plan' } },
  { id: 'journey-nursery', o: 'landscape', seed: 8, scene: { t: 'nursery' } },
  { id: 'journey-trellis', o: 'landscape', seed: 4, scene: { t: 'trellis' } },
  { id: 'journey-plant', o: 'landscape', seed: 6, scene: { t: 'sapling' } },
  { id: 'journey-prune', o: 'landscape', seed: 9, scene: { t: 'prune' } },
  { id: 'cat-apple', o: 'portrait', seed: 21, scene: { t: 'fruit', fruit: 'gala', bg: '#E4EBD3' } },
  fr('cat-walnut', 'walnut', '#E8E6CF', 22), fr('cat-stone', 'cherry', '#EFE0D3', 23),
  { id: 'cat-infra', o: 'portrait', seed: 24, scene: { t: 'trellis' } },
  { id: 'cat-consult', o: 'portrait', seed: 25, scene: { t: 'prune' } },
  fr('apple-gala', 'gala', '#E4EBD3', 31), fr('apple-red-delicious', 'delicious', '#E9E0D0', 32), fr('apple-granny-smith', 'granny', '#E3EBD8', 33),
  fr('walnut-chandler', 'walnut', '#E8E6CF', 34), fr('walnut-franquette', 'walnut', '#DFE7CF', 35),
  fr('cherry', 'cherry', '#EFE0D3', 36), fr('plum', 'plum', '#E6DDE8', 37), fr('apricot', 'apricot', '#F3E6CF', 38),
  fr('kiwi', 'kiwi', '#E3EAD2', 39), fr('persimmon', 'persimmon', '#F1E4CC', 40), fr('pomegranate', 'pomegranate', '#EEDCD3', 41),
  { id: 'infra-trellis', o: 'portrait', seed: 42, scene: { t: 'trellis' } },
  { id: 'infra-drip', o: 'portrait', seed: 43, scene: { t: 'sapling' } },
  { id: 'consultancy', o: 'portrait', seed: 44, scene: { t: 'prune' } },
];
