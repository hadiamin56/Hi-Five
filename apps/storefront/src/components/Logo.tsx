export function Mark({ size = 36, tone = 'dark' }: { size?: number; tone?: 'dark' | 'light' }) {
  const g = tone === 'dark' ? '#1E4D2B' : '#F5F0E3'; const r = tone === 'dark' ? '#B8322A' : '#F08A7E';
  const leaf = (a: number, f: string, l: number) => <g key={a} transform={`translate(32 56) rotate(${a})`}><path d={`M0 0 C ${-l * 0.2} ${-l * 0.3}, ${-l * 0.17} ${-l * 0.75}, 0 ${-l} C ${l * 0.17} ${-l * 0.75}, ${l * 0.2} ${-l * 0.3}, 0 0Z`} fill={f} /></g>;
  return <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden>{[leaf(-80, r, 26), leaf(-42, g, 33), leaf(-14, g, 38), leaf(14, g, 38), leaf(42, g, 33)]}<path d="M26 56h12" stroke={g} strokeWidth="3" strokeLinecap="round" /></svg>;
}
