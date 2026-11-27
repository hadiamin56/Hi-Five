export const Mark = ({ light }: { light?: boolean }) => {
  const g = light ? '#F5F0E3' : '#1E4D2B'; const r = light ? '#F08A7E' : '#B8322A';
  const leaf = (a: number, f: string, l: number) => <g key={a} transform={`translate(32 56) rotate(${a})`}><path d={`M0 0 C ${-l * 0.2} ${-l * 0.3}, ${-l * 0.17} ${-l * 0.75}, 0 ${-l} C ${l * 0.17} ${-l * 0.75}, ${l * 0.2} ${-l * 0.3}, 0 0Z`} fill={f} /></g>;
  return <svg width="28" height="28" viewBox="0 0 64 64" aria-hidden>{[leaf(-80, r, 26), leaf(-42, g, 33), leaf(-14, g, 38), leaf(14, g, 38), leaf(42, g, 33)]}</svg>;
};
