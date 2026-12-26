import type { Exercise } from "./exercises";
import { mainJoint, POINTS, type Landmark } from "./rep-counter";
import { METRE } from "./sample";

const BONES = [
  [11, 12], [23, 24], [11, 23], [12, 24],
  [11, 13], [13, 15], [12, 14], [14, 16],
  [23, 25], [25, 27], [24, 26], [26, 28],
] as const;
const JOINTS = Object.values(POINTS).flat();

const BONE = "#14584a";
const OUTLINE = "#f6e7d3";
const INK = "#2b1608";
const CLAY = "#a3361a";

type Picture = { videoWidth: number; videoHeight: number };

/** Draws the tracked body over the mirrored, cropped camera picture. The sample player is drawn first, and never cropped. */
export function drawBody(
  canvas: HTMLCanvasElement,
  video: Picture,
  points: Landmark[] | undefined,
  exercise: Exercise,
  angleAt: (side: 0 | 1) => number,
  sample = false,
) {
  const context = canvas.getContext("2d");
  if (!context) return;
  const ratio = window.devicePixelRatio || 1;
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  if (canvas.width !== Math.round(width * ratio)) canvas.width = Math.round(width * ratio);
  if (canvas.height !== Math.round(height * ratio)) canvas.height = Math.round(height * ratio);
  context.setTransform(ratio, 0, 0, ratio, 0, 0);
  context.clearRect(0, 0, width, height);
  if (!points || !video.videoWidth) return;

  // The video uses object-fit: cover, so match its scale and crop.
  const scale = (sample ? Math.min : Math.max)(width / video.videoWidth, height / video.videoHeight);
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

  // The angle that decides the rep, written next to its joint.
  const joint = POINTS[mainJoint(exercise)];
  const side = (points[joint[0]]?.visibility ?? 0) >= (points[joint[1]]?.visibility ?? 0) ? 0 : 1;
  if (!seen(joint[side])) return;
  const { x, y } = place(joint[side]);
  const label = `${Math.round(angleAt(side))}°`;
  context.font = "700 17px system-ui, sans-serif";
  const labelWidth = context.measureText(label).width + 16;
  const left = Math.min(width - labelWidth - 8, Math.max(8, x + 14));
  context.fillStyle = INK;
  context.beginPath();
  context.roundRect(left, y - 14, labelWidth, 28, 8);
  context.fill();
  context.fillStyle = "white";
  context.textBaseline = "middle";
  context.fillText(label, left + 8, y + 1);
}

/** The pehelwan from the exercise demos, in the pose of the sample player. `metre` is in pixels. */
function drawPlayer(context: CanvasRenderingContext2D, place: (index: number) => { x: number; y: number }, metre: number, exercise: Exercise) {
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
  const facing = exercise === "jumpingJacks" || exercise === "armRaises";
  const [hip, shoulder] = [middle("hip"), middle("shoulder")];

  context.lineJoin = "round";
  context.fillStyle = "rgb(20 88 74 / 0.2)";
  context.beginPath();
  context.ellipse(exercise === "pushups" ? hip.x : middle("ankle").x, Math.max(...POINTS.ankle.map((i) => place(i).y)) + 0.1 * metre, (exercise === "pushups" ? 0.85 : 0.55) * metre, 0.06 * metre, 0, 0, 2 * Math.PI);
  context.fill();

  for (const side of [0, 1] as const) stroke(INK, 0.12, [POINTS.hip, POINTS.knee, POINTS.ankle].map((part) => place(part[side])));
  if (!facing && exercise === "squats") {
    const ankle = middle("ankle");
    stroke(INK, 0.1, [ankle, { x: ankle.x + Math.sign(place(POINTS.wrist[0]).x - ankle.x || 1) * 0.14 * metre, y: ankle.y }]);
  }
  stroke(CLAY, facing ? 0.34 : 0.22, [hip, shoulder]);
  for (const side of [0, 1] as const) stroke(INK, 0.1, [POINTS.shoulder, POINTS.elbow, POINTS.wrist].map((part) => place(part[side])));
  const head = place(0);
  context.fillStyle = INK;
  context.beginPath();
  context.arc(head.x, head.y, 0.13 * metre, 0, 2 * Math.PI);
  context.fill();
}
