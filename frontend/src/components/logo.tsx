/** A gada (mace) with sound waves. The mace swings only where the logo is the main picture. */
export function Logo({ swing = false, className = "" }: { swing?: boolean; className?: string }) {
  return (
    <svg viewBox="0 0 64 64" aria-hidden className={className}>
      <rect width="64" height="64" rx="18" className="fill-clay" />
      <g className={swing ? "swing" : ""}>
        <path d="M32 33L16 49" className="stroke-mitti" strokeWidth="7" strokeLinecap="round" />
        <circle cx="14" cy="51" r="4.5" className="fill-mitti" />
        <circle cx="37" cy="28" r="12" className="fill-mitti" />
        <path d="M30 21L44 35" className="stroke-clay" strokeWidth="2.5" />
      </g>
      <g className="fill-none stroke-marigold" strokeWidth="4" strokeLinecap="round">
        <path className="wave" d="M40 10A18 18 0 0 1 55 25" />
        <path className="wave" style={{ animationDelay: "0.3s" }} d="M42 3.5A25 25 0 0 1 61 24" />
      </g>
    </svg>
  );
}
