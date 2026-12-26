import type { Point, Side } from "@/tracking/sample";
import { poseOf, type Pose, type Posed } from "@/tracking/poses";

const SECONDS = 2.4;
const SCALE = 118;
/** From metres to the 340 by 280 picture, with the floor just above its lower edge. */
const place = ([x, y]: Point): Point => [170 + x * SCALE, 252 + y * SCALE];
const line = (points: Point[]) => points.map((point) => place(point).map(Math.round).join(",")).join(" ");
const middle = (a: Point, b: Point): Point => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];

const legOf = ({ hip, knee, ankle }: Side) => [hip, knee, ankle];
const armOf = ({ shoulder, elbow, wrist }: Side) => [shoulder, elbow, wrist];
const torsoOf = ({ near, far }: Pose) => [middle(near.shoulder, far.shoulder), middle(near.hip, far.hip)];

/** The pehelwan in one pose, or moving through several. `color` replaces the usual colours, for showing a fault. */
export function Figure({ poses, color }: { poses: Pose[]; color?: string }) {
  const still = poses[0];
  const wide = Math.abs(still.near.shoulder[0] - still.far.shoulder[0]) > 0.1;
  const parts: [name: string, className: string, width: number, read: (pose: Pose) => Point[]][] = [
    ["far arm", "stroke-ink", 13, ({ far }) => armOf(far)],
    ["far leg", "stroke-ink", 15, ({ far }) => legOf(far)],
    ["near leg", "stroke-ink", 15, ({ near }) => legOf(near)],
    ["torso", "stroke-clay", wide ? 38 : 26, torsoOf],
    ["near arm", "stroke-ink", 13, ({ near }) => armOf(near)],
  ];
  const moving = (attributeName: string, read: (pose: Pose) => string) =>
    poses.length > 1 && <animate attributeName={attributeName} values={poses.map(read).join(";")} dur={`${SECONDS}s`} repeatCount="indefinite" />;
  const [cx, cy] = place(still.head);
  return (
    <g strokeLinecap="round" strokeLinejoin="round">
      {parts.map(([name, className, width, read]) => (
        <polyline key={name} points={line(read(still))} strokeWidth={color ? width * 0.8 : width} className={`fill-none ${color ? `stroke-${color}` : className}`}>
          {moving("points", (pose) => line(read(pose)))}
        </polyline>
      ))}
      <circle cx={cx} cy={cy} r="17" className={color ? `fill-${color}` : "fill-ink"}>
        {moving("cx", ({ head }) => place(head)[0].toFixed(1))}
        {moving("cy", ({ head }) => place(head)[1].toFixed(1))}
      </circle>
    </g>
  );
}

/** One whole rep from start to finish. A hold is a single picture. */
export function PosedFigure({ exercise }: { exercise: Posed }) {
  const held = exercise === "plank" || exercise === "wallSit" || exercise === "gluteBridge" || exercise === "treePose";
  const poses = held ? [poseOf(exercise, 1)] : Array.from({ length: 17 }, (_, i) => poseOf(exercise, (1 - Math.cos((i / 16) * 2 * Math.PI)) / 2, i > 8));
  return (
    <>
      {exercise === "wallSit" && <path d="M133 88V252" className="stroke-line" strokeWidth="9" strokeLinecap="round" />}
      <Figure poses={poses} />
    </>
  );
}
