import type { Check, Exercise } from "@/tracking/exercises";
import { FAULT_POSES } from "@/tracking/poses";
import { Athlete } from "./athlete";
import { Figure } from "./posed-figure";

type Point = [x: number, y: number];
/** Ink is the part that does not change, red the fault, green the correct position. */
type Picture = { head?: Point; ink: string; bad: string; good: string; badHead?: Point; goodHead?: Point; arrows?: string };

const TORSO = "M180 100V200M148 205H212";
const ARMS_DOWN = "M180 120L110 168M180 120L250 168";
const FRONT_HEAD: Point = [180, 62];

const PICTURES: Partial<Record<Check, Picture>> = {
  tall: {
    ink: "M150 205L140 355M210 205L220 355M150 205H210",
    bad: "M180 200L250 118",
    good: "M180 200V100",
    badHead: [274, 88],
    goodHead: [180, 62],
  },
  legsStraight: {
    ink: "M150 355H188",
    bad: "M156 350L214 292L140 224L232 206L240 290",
    good: "M156 350L150 280L132 204L226 226L228 320",
    badHead: [266, 196],
    goodHead: [258, 246],
  },
  knees: {
    head: FRONT_HEAD,
    ink: TORSO + ARMS_DOWN,
    bad: "M150 205L166 278L126 355M210 205L194 278L234 355",
    good: "M150 205L112 272L126 355M210 205L248 272L234 355",
    arrows: "M92 250H62M72 240L62 250L72 260M268 250H298M288 240L298 250L288 260",
  },
  feet: {
    head: FRONT_HEAD,
    ink: `${TORSO}M180 120L108 40M180 120L252 40`,
    bad: "M160 208L158 355M200 208L202 355",
    good: "M150 208L88 352M210 208L272 352",
    arrows: "M66 320H36M46 310L36 320L46 330M294 320H324M314 310L324 320L314 330",
  },
  hands: {
    head: FRONT_HEAD,
    ink: `${TORSO}M150 208L100 352M210 208L260 352`,
    bad: "M180 120L88 108M180 120L272 108",
    good: "M180 120L94 30M180 120L266 30",
  },
  chest: {
    ink: "M250 330H262",
    bad: "M110 180L250 330M110 180L112 330",
    good: "M104 290L250 330M104 290L150 296L112 330",
    badHead: [82, 150],
    goodHead: [68, 276],
  },
  hips: {
    head: [82, 150],
    ink: "M110 180L112 330",
    bad: "M110 180L185 312L290 330",
    good: "M110 180L196 252L290 330",
  },
  height: {
    head: FRONT_HEAD,
    ink: `${TORSO}M150 208L148 355M210 208L212 355`,
    bad: "M180 120L88 84M180 120L272 84",
    good: "M180 120L132 96L128 14M180 120L228 96L232 14",
  },
  elbows: {
    head: FRONT_HEAD,
    ink: `${TORSO}M150 208L148 355M210 208L212 355`,
    bad: "M180 120L96 112L124 36M180 120L264 112L236 36",
    good: "M180 120L102 18M180 120L258 18",
  },
  depth: {
    ink: "M176 355H214",
    bad: "M176 350L206 278L150 226L186 138L262 156",
    good: "M176 350L222 282L122 290L164 196L252 196",
    badHead: [204, 92],
    goodHead: [184, 150],
  },
  back: {
    ink: "M214 355H176L222 282L122 280",
    bad: "M122 280C112 200 150 164 216 190",
    good: "M122 280L172 186L260 190",
    badHead: [254, 212],
    goodHead: [192, 140],
  },
};

/** The fault in red fading into the correct position in green. */
export function FormPicture({ check, exercise, className }: { check: Check; exercise: Exercise; className?: string }) {
  const poses = FAULT_POSES[check];
  if (poses) {
    return (
      <svg viewBox="0 0 340 280" aria-hidden className={className}>
        <g className="bad">
          <Figure poses={[poses.bad]} color="clay" />
        </g>
        <g className="good">
          <Figure poses={[poses.good]} color="green" />
        </g>
      </svg>
    );
  }
  const picture = PICTURES[check];
  // One of the player's own: the figure shows the whole movement.
  if (!picture) return <Athlete exercise={exercise} className={className} />;
  const { head, ink, bad, good, badHead, goodHead, arrows } = picture;
  return (
    <svg viewBox="30 0 300 370" aria-hidden className={className} strokeLinecap="round" strokeLinejoin="round">
      <path d={ink} className="fill-none stroke-ink" strokeWidth="18" />
      {head && <circle cx={head[0]} cy={head[1]} r="28" className="fill-ink" />}
      <g className="bad">
        <path d={bad} className="fill-none stroke-clay" strokeWidth="14" />
        {badHead && <circle cx={badHead[0]} cy={badHead[1]} r="26" className="fill-clay" />}
      </g>
      <g className="good">
        <path d={good} className="fill-none stroke-green" strokeWidth="14" />
        {goodHead && <circle cx={goodHead[0]} cy={goodHead[1]} r="26" className="fill-green" />}
        {arrows && <path d={arrows} className="fill-none stroke-green" strokeWidth="5" />}
      </g>
    </svg>
  );
}
