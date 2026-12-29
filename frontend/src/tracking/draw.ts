import { mainJoint, POINTS, type Counted, type Landmark, type Progress } from "./rep-counter";
import type { BuiltIn, Check } from "./exercises";
import type { Part } from "./moves";
import { METRE } from "./sample";

const BONES = [
  [11, 12], [23, 24], [11, 23], [12, 24],
  [11, 13], [13, 15], [12, 14], [14, 16],
  [23, 25], [25, 27], [24, 26], [26, 28],
] as const;
const JOINTS = Object.values(POINTS).flat();

const ARM: [Part, Part][] = [["shoulder", "elbow"], ["elbow", "wrist"]];
const TORSO: [Part, Part][] = [["shoulder", "hip"]];
const THIGH: [Part, Part][] = [["hip", "knee"]];
const SHIN: [Part, Part][] = [["knee", "ankle"]];
/** The part of the body each mistake is about. */
const AT_FAULT: Record<Exclude<Check, "fullRange">, [Part, Part][]> = {
  depth: THIGH, lungeDeep: THIGH, kneeHigh: THIGH,
  knees: [...THIGH, ...SHIN], legHigh: [...THIGH, ...SHIN], legsStraight: [...THIGH, ...SHIN],
  feet: SHIN,
  back: TORSO, tall: TORSO, reachLow: TORSO, bendMore: TORSO,
  hips: [...TORSO, ...THIGH],
  hands: ARM, height: ARM, elbows: ARM, chest: ARM, curlFull: ARM,
  elbowsUp: [["shoulder", "elbow"]], handsOnShoulders: [["elbow", "wrist"]],
};
/** Every bone, for a mistake in an exercise of the player's own: those next to the joint it is counted by. */
const NEXT_TO = (part: Part) => [...ARM, ...TORSO, ...THIGH, ...SHIN].filter((bone) => bone.includes(part));

const BONE = "#14584a";
const OUTLINE = "#f6e7d3";
const INK = "#2b1608";
const CLAY = "#a3361a";

/** Where the bar goes. In a duel, `half` is a narrow picture and `low` is a short, wide one for push-ups. */
export type Bar = "left" | "right" | "half" | "low";

/** There is no bar without `bar`. */
export type Marks = { wrong?: Check[]; progress?: Progress; bar?: Bar };

type Picture = { videoWidth: number; videoHeight: number };

/** Clears the canvas and sets it up to be drawn on in ordinary pixels. */
function clear(canvas: HTMLCanvasElement) {
  const context = canvas.getContext("2d");
  if (!context) return null;
  const ratio = window.devicePixelRatio || 1;
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  if (canvas.width !== Math.round(width * ratio)) canvas.width = Math.round(width * ratio);
  if (canvas.height !== Math.round(height * ratio)) canvas.height = Math.round(height * ratio);
  context.setTransform(ratio, 0, 0, ratio, 0, 0);
  context.clearRect(0, 0, width, height);
  return { context, width, height };
}

/** Draws a body as the pehelwan, always whole and standing on the floor of the canvas. Joints are in metres. */
export function drawFigure(canvas: HTMLCanvasElement, body: Landmark[], exercise: BuiltIn) {
  const surface = clear(canvas);
  if (!surface) return;
  const { context, width, height } = surface;
  const lying = exercise === "pushups";
  // Room for a tall player with both arms up or out, so the figure never changes size.
  const metre = lying ? Math.min(width / 2.1, height / 1.1) : Math.min(width / 1.75, height / 2.5);
  const middle = (parts: (keyof typeof POINTS)[], along: "x" | "y") => {
    const joints = parts.flatMap((part) => POINTS[part].map((index) => body[index][along]));
    return joints.reduce((sum, value) => sum + value, 0) / joints.length;
  };
  const centre = middle(lying ? ["shoulder", "ankle"] : ["ankle"], "x");
  const floor = Math.max(...[...POINTS.ankle, ...(lying ? POINTS.wrist : [])].map((index) => body[index].y));
  // Mirrored, like the camera picture.
  const place = (index: number) => ({ x: width / 2 - (body[index].x - centre) * metre, y: height - 0.2 * metre + (body[index].y - floor) * metre });
  context.lineCap = "round";
  drawPlayer(context, place, metre, exercise);
}

/**
 * Draws the tracked body over the mirrored camera picture. `whole` means the picture is shown without cropping.
 * The sample player is drawn first, and never cropped.
 */
export function drawBody(
  canvas: HTMLCanvasElement,
  video: Picture,
  points: Landmark[] | undefined,
  exercise: Counted,
  angleAt: (side: 0 | 1) => number,
  sample = false,
  whole = sample,
  { wrong = [], progress, bar }: Marks = {},
) {
  const surface = clear(canvas);
  if (!surface || !points || !video.videoWidth) return;
  const { context, width, height } = surface;

  // Match the scale and crop of the video's object-fit, which is cover or, for the whole picture, contain.
  const scale = (whole ? Math.min : Math.max)(width / video.videoWidth, height / video.videoHeight);
  const shownWidth = video.videoWidth * scale;
  const shownHeight = video.videoHeight * scale;
  const place = (index: number) => ({
    x: width - (points[index].x * shownWidth - (shownWidth - width) / 2),
    y: points[index].y * shownHeight - (shownHeight - height) / 2,
  });
  const seen = (index: number) => (points[index]?.visibility ?? 0) > 0.5;

  context.lineCap = "round";
  if (sample) drawPlayer(context, place, METRE * shownHeight, exercise);
  for (const [color, thickness] of [[OUTLINE, 11], [BONE, 6]] as const) {
    context.strokeStyle = color;
    context.lineWidth = thickness;
    context.beginPath();
    for (const [a, b] of BONES) {
      if (!seen(a) || !seen(b)) continue;
      const from = place(a);
      const to = place(b);
      context.moveTo(from.x, from.y);
      context.lineTo(to.x, to.y);
    }
    context.stroke();
  }
  // What went wrong in the last rep, thicker and in red.
  const faulty = wrong.flatMap((check) => (check === "fullRange" ? NEXT_TO(mainJoint(exercise)) : AT_FAULT[check]));
  for (const [color, thickness] of [[OUTLINE, 19], [CLAY, 13]] as const) {
    context.strokeStyle = color;
    context.lineWidth = thickness;
    context.beginPath();
    for (const [a, b] of faulty) {
      for (const side of [0, 1] as const) {
        const [one, other] = [POINTS[a][side], POINTS[b][side]];
        if (!seen(one) || !seen(other)) continue;
        const [from, to] = [place(one), place(other)];
        context.moveTo(from.x, from.y);
        context.lineTo(to.x, to.y);
      }
    }
    context.stroke();
  }
  for (const index of JOINTS) {
    if (!seen(index)) continue;
    const { x, y } = place(index);
    context.beginPath();
    context.arc(x, y, 6.5, 0, 2 * Math.PI);
    context.fillStyle = BONE;
    context.fill();
    context.lineWidth = 2;
    context.strokeStyle = OUTLINE;
    context.stroke();
  }

  if (progress && bar) drawBar(context, width, height, progress, bar);

  // The angle that decides the rep, written next to its joint.
  const joint = POINTS[mainJoint(exercise)];
  const side = (points[joint[0]]?.visibility ?? 0) >= (points[joint[1]]?.visibility ?? 0) ? 0 : 1;
  if (!seen(joint[side])) return;
  const { x, y } = place(joint[side]);
  const label = `${Math.round(angleAt(side))}°`;
  context.font = "700 17px system-ui, sans-serif";
  const labelWidth = context.measureText(label).width + 16;
  const left = Math.min(width - labelWidth - (bar === "right" ? 56 : 8), Math.max(8, x + 14));
  context.fillStyle = INK;
  context.beginPath();
  context.roundRect(left, y - 14, labelWidth, 28, 8);
  context.fill();
  context.fillStyle = "white";
  context.textBaseline = "middle";
  context.fillText(label, left + 8, y + 1);
}

/** A place for the bar that is clear of everything written over the picture. */
function barPlace(canvas: HTMLCanvasElement, width: number, height: number, side: Bar) {
  if (side === "half") {
    // Under the clean reps, which start above the picture if it does not fill the half. "Not counted" goes below.
    const top = Math.max(20, 100 - (canvas.parentElement?.offsetTop ?? 0));
    return { left: 16, top, tall: Math.min(200, height - top - 78), wide: 14, radius: 13 };
  }
  // Beside the clock.
  if (side === "low") return { left: width - 112, top: 20, tall: Math.min(160, height - 44), wide: 14, radius: 13 };
  const large = { wide: 20, radius: 17 };
  // In practice there is a message below.
  if (side === "left") return { ...large, left: 24, top: 32, tall: Math.min(260, height - 32 - 136) };
  // Under the combo badge, clear of the form chips, and of the umpire's note if there is room.
  const room = height - 104;
  return { ...large, left: width - 44, top: 104, tall: Math.min(260, room - (room >= 270 ? 160 : 80)) };
}

/** How much further to go. It fills the way the body moves, and turns green when the range is enough. */
function drawBar(context: CanvasRenderingContext2D, width: number, height: number, { filled, enough, down }: Progress, side: Bar) {
  const { left, top, tall, wide, radius } = barPlace(context.canvas, width, height, side);
  // A small screen has no room for it. The angle is still shown.
  if (tall < 60) return;
  const goal = down ? top + tall : top;
  context.fillStyle = OUTLINE;
  context.beginPath();
  context.roundRect(left - 4, top - 4, wide + 8, tall + 8, 14);
  context.fill();
  context.fillStyle = "#d9be97";
  context.beginPath();
  context.roundRect(left, top, wide, tall, 10);
  context.fill();
  context.save();
  context.clip();
  context.fillStyle = enough ? BONE : INK;
  context.fillRect(left, down ? top : top + tall * (1 - filled), wide, tall * filled);
  context.restore();
  // The goal, with a tick once it is reached, so that colour is not the only sign.
  const x = left + wide / 2;
  context.beginPath();
  context.arc(x, goal, radius, 0, 2 * Math.PI);
  context.fillStyle = enough ? BONE : OUTLINE;
  context.fill();
  context.lineWidth = 4;
  context.strokeStyle = enough ? OUTLINE : BONE;
  context.stroke();
  if (!enough) return;
  context.beginPath();
  context.moveTo(x - 7, goal);
  context.lineTo(x - 2, goal + 5);
  context.lineTo(x + 7, goal - 5);
  context.stroke();
}

/** The pehelwan from the exercise demos, in the pose of the sample player or a friend. `metre` is in pixels. */
function drawPlayer(context: CanvasRenderingContext2D, place: (index: number) => { x: number; y: number }, metre: number, exercise: Counted) {
  const middle = (part: keyof typeof POINTS) => {
    const [a, b] = POINTS[part].map(place);
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  };
  const stroke = (color: string, width: number, line: { x: number; y: number }[]) => {
    context.strokeStyle = color;
    context.lineWidth = width * metre;
    context.beginPath();
    line.forEach(({ x, y }) => context.lineTo(x, y));
    context.stroke();
  };
  const [hip, shoulder] = [middle("hip"), middle("shoulder")];
  // How much of the front we see. From the side the shoulders are one behind the other.
  const across = Math.abs(place(POINTS.shoulder[0]).x - place(POINTS.shoulder[1]).x) / metre;

  context.lineJoin = "round";
  context.fillStyle = "rgb(20 88 74 / 0.2)";
  context.beginPath();
  context.ellipse(exercise === "pushups" ? hip.x : middle("ankle").x, Math.max(...POINTS.ankle.map((i) => place(i).y)) + 0.1 * metre, (exercise === "pushups" ? 0.85 : 0.55) * metre, 0.06 * metre, 0, 0, 2 * Math.PI);
  context.fill();

  for (const side of [0, 1] as const) stroke(INK, 0.12, [POINTS.hip, POINTS.knee, POINTS.ankle].map((part) => place(part[side])));
  if (across < 0.2 && exercise === "squats") {
    const ankle = middle("ankle");
    stroke(INK, 0.1, [ankle, { x: ankle.x + Math.sign(place(POINTS.wrist[0]).x - ankle.x || 1) * 0.14 * metre, y: ankle.y }]);
  }
  stroke(CLAY, Math.max(0.22, Math.min(0.34, across)), [hip, shoulder]);
  for (const side of [0, 1] as const) stroke(INK, 0.1, [POINTS.shoulder, POINTS.elbow, POINTS.wrist].map((part) => place(part[side])));
  const head = place(0);
  context.fillStyle = INK;
  context.beginPath();
  context.arc(head.x, head.y, 0.13 * metre, 0, 2 * Math.PI);
  context.fill();
}
