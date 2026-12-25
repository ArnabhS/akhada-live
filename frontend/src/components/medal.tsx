const METALS = {
  gold: { rim: "#C9820F", face: "#F0B441", mark: "#7A4A05" },
  silver: { rim: "#A39A8C", face: "#DDD6CB", mark: "#544A3E" },
  bronze: { rim: "#94532A", face: "#D08B58", mark: "#5A2D12" },
  plain: { rim: "#C9A97F", face: "#EBD3B2", mark: "#6B4E3A" },
};
export type Metal = keyof typeof METALS;

/** A medal inside a wreath. It carries a place number, or one to four stars for a rank. */
export function Medal({ metal, place, stars = 0, className = "" }: { metal: Metal; place?: number; stars?: number; className?: string }) {
  const { rim, face, mark } = METALS[metal];
  // Degrees away from the bottom, the same on both sides, open at the top.
  const leaves = [20, 46, 72, 98, 124].flatMap((angle) => [angle, -angle]);
  return (
    <svg viewBox="0 0 64 64" aria-hidden className={className}>
      {leaves.map((angle) => (
        <ellipse key={angle} rx="3" ry="6.5" fill={rim} transform={`rotate(${angle} 32 32) translate(32 58) rotate(${angle > 0 ? 62 : -62})`} />
      ))}
      <circle cx="32" cy="32" r="22" fill={rim} />
      <circle cx="32" cy="32" r="17.5" fill={face} />
      {place !== undefined && (
        <text x="32" y="32" dy="0.36em" textAnchor="middle" fill={mark} fontWeight="800" fontSize={place > 9 ? 18 : 22}>
          {place}
        </text>
      )}
      {Array.from({ length: stars }, (_, i) => (
        <path
          key={i}
          d="M0-5.5L1.6-1.9L5.5-1.6L2.5 1L3.4 4.8L0 2.7L-3.4 4.8L-2.5 1L-5.5-1.6L-1.6-1.9Z"
          fill={mark}
          transform={`translate(${32 + (stars === 4 ? [-6, 6, -6, 6][i] : stars === 3 ? [0, -6.5, 6.5][i] : (i - (stars - 1) / 2) * 12)} ${32 + (stars === 4 ? [-6, -6, 6, 6][i] : stars === 3 ? [-6, 5, 5][i] : 0)}) scale(${stars === 1 ? 1.7 : 1})`}
        />
      ))}
    </svg>
  );
}

export const placeMetal = (place: number): Metal => (["gold", "silver", "bronze"] as const)[place - 1] ?? "plain";
