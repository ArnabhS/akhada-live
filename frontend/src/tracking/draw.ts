import type { Exercise } from "./exercises";
import { POINTS, type Landmark } from "./rep-counter";

const BONES = [
  [11, 12], [23, 24], [11, 23], [12, 24],
  [11, 13], [13, 15], [12, 14], [14, 16],
  [23, 25], [25, 27], [24, 26], [26, 28],
] as const;
const JOINTS = Object.values(POINTS).flat();

const BONE = "#2b7bea";
const JOINT = "#e8632b";
const INK = "#1e1e1e";

/** Draws the tracked body over the mirrored, cropped camera picture. */
export function drawBody(
  canvas: HTMLCanvasElement,
  video: HTMLVideoElement,
  points: Landmark[] | undefined,
  exercise: Exercise,
  angleAt: (side: 0 | 1) => number,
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
  const scale = Math.max(width / video.videoWidth, height / video.videoHeight);
  const shownWidth = video.videoWidth * scale;
  const shownHeight = video.videoHeight * scale;
  const place = (index: number) => ({
    x: width - (points[index].x * shownWidth - (shownWidth - width) / 2),
    y: points[index].y * shownHeight - (shownHeight - height) / 2,
  });
  const seen = (index: number) => (points[index]?.visibility ?? 0) > 0.5;

  context.lineCap = "round";
  for (const [color, thickness] of [["rgba(255,255,255,0.9)", 10], [BONE, 6]] as const) {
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
    context.fillStyle = JOINT;
    context.fill();
    context.lineWidth = 2;
    context.strokeStyle = "white";
    context.stroke();
  }

  // The angle that decides the rep, written next to its joint.
  const joint = exercise === "squats" ? POINTS.knee : POINTS.shoulder;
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
