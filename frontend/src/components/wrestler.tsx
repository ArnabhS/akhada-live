type Look = { back: string; band: string; vest: string; tache: number; hair: number };

const BACKS = ["#EFDCBC", "#E3B98E", "#BFD3C4", "#E9C46A", "#E0A48F", "#D9BE97"];
const BANDS = ["#A3361A", "#14584A", "#FFFFFF", "#E8A020"];
const VESTS = ["#A3361A", "#14584A", "#2B1608", "#C97B2B"];
const SKIN = "#9A6240";
const INK = "#2B1608";

/** The same name always gets the same face. */
function lookOf(name: string): Look {
  let seed = 7;
  for (const char of name) seed = (seed * 31 + char.codePointAt(0)!) >>> 0;
  const pick = (count: number) => {
    seed = (seed * 1103515245 + 12345) >>> 0;
    return (seed >>> 16) % count;
  };
  const look = { back: BACKS[pick(6)], band: BANDS[pick(4)], vest: VESTS[pick(4)], tache: pick(4), hair: pick(4) };
  return look.hair === 2 ? { ...look, tache: 0 } : look;
}

const RIVAL_LOOKS: Record<string, Look> = {
  chhotu: { back: "#E9C46A", band: "#14584A", vest: "#14584A", tache: 0, hair: 1 },
  bijli: { back: "#BFD3C4", band: "#A3361A", vest: "#A3361A", tache: 0, hair: 2 },
  rustam: { back: "#E0A48F", band: "#E8A020", vest: "#2B1608", tache: 3, hair: 3 },
};

/** Head and neck, centred on x = 50 with the chin at y = 66. */
function Head({ look }: { look: Look }) {
  const line = { fill: "none", stroke: INK, strokeLinecap: "round" as const };
  return (
    <g>
      {look.hair === 2 && <path d="M69 30q9 14 3 32q-3 9 1 13" {...line} strokeWidth="8" />}
      <path d="M42 58h16v16H42z" fill={SKIN} />
      <circle cx="29.5" cy="44" r="4.5" fill={SKIN} />
      <circle cx="70.5" cy="44" r="4.5" fill={SKIN} />
      <rect x="30" y="20" width="40" height="46" rx="19" fill={SKIN} />
      {look.hair === 1 && <circle cx="50" cy="14" r="7" fill={INK} />}
      <path d="M30 36q0-19 20-19t20 19z" fill={INK} />
      {look.hair === 3 ? (
        <path d="M27 36q-3-25 23-25t23 25q-23-10-46 0z" fill={look.band} />
      ) : (
        <path d="M29.5 31h41v7h-41z" fill={look.band} />
      )}
      <circle cx="42" cy="45" r="2.4" fill={INK} />
      <circle cx="58" cy="45" r="2.4" fill={INK} />
      {look.tache === 1 && <path d="M43 54q7-4 14 0" {...line} strokeWidth="3.6" />}
      {look.tache === 2 && <path d="M39 55q6 0 11-4q5 4 11 4" {...line} strokeWidth="4" />}
      {look.tache === 3 && <path d="M35 50q3 6 15 2q12 4 15-2" {...line} strokeWidth="4.4" />}
      <path d={look.tache ? "M46 60q4 2 8 0" : "M43 55q7 6 14 0"} {...line} strokeWidth="2.4" />
    </g>
  );
}

/** A player's face in a round frame. Rivals have their own. */
export function Face({ name, className = "" }: { name: string; className?: string }) {
  const look = RIVAL_LOOKS[name] ?? lookOf(name);
  return (
    <svg viewBox="0 0 100 100" aria-hidden className={`overflow-hidden rounded-full ${className}`}>
      <path d="M0 0h100v100H0z" fill={look.back} />
      <path d="M12 104q2-32 38-32t38 32z" fill={SKIN} />
      <path d="M27 104l3-29q20 14 40 0l3 29z" fill={look.vest} />
      <Head look={look} />
    </svg>
  );
}

/** Seen to the waist, for standing on the podium. The champion lifts the gada. */
export function OnPodium({ name, champion, className = "" }: { name: string; champion: boolean; className?: string }) {
  const look = lookOf(name);
  const arm = { fill: "none", stroke: SKIN, strokeWidth: 13, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  return (
    <svg viewBox="0 0 120 150" aria-hidden className={className}>
      {champion ? (
        <path d="M34 98L14 66L24 26M86 98L106 66L96 26" {...arm} />
      ) : (
        <path d="M33 98L16 124L36 144M87 98L104 124L84 144" {...arm} />
      )}
      <path d="M28 152q-4-42 4-54q8-8 28-8t28 8q8 12 4 54z" fill={SKIN} />
      <path d="M36 152l2-60q22 18 44 0l2 60z" fill={look.vest} />
      <path d="M33 138h54v9H33z" fill={look.band} />
      <g transform="translate(10 22)">
        <Head look={look} />
      </g>
      {champion && (
        <g>
          <path d="M8 20h88" stroke="#E8A020" strokeWidth="6" strokeLinecap="round" />
          <path d="M8 13v14" stroke="#E8A020" strokeWidth="5" strokeLinecap="round" />
          <circle cx="100" cy="20" r="14" fill="#E8A020" />
          <path d="M94 8.5q-5 11.5 0 23M106 8.5q5 11.5 0 23" stroke="#B87410" strokeWidth="2.5" fill="none" />
          <path d="M112 20h5" stroke="#E8A020" strokeWidth="6" strokeLinecap="round" />
          <circle cx="24" cy="22" r="7.5" fill={SKIN} />
          <circle cx="83" cy="22" r="7.5" fill={SKIN} />
        </g>
      )}
    </svg>
  );
}
