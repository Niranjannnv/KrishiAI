import { CatmullRomCurve3, MathUtils, Vector3 } from "three";

const { lerp, smoothstep } = MathUtils;

/** From small and far at the top left, over the top, to large and close at the bottom right. */
const path = new CatmullRomCurve3(
  [
    [-3.6, 2.5, -11],
    [-1.2, 3.1, -7.5],
    [1.4, 2.7, -4.2],
    [2.9, 1.3, -1.6],
    [3.05, -0.6, 0.9],
    [2.55, -2.7, 3.0],
    [1.9, -5.9, 4.6],
  ].map(([x, y, z]) => new Vector3(x, y, z))
);

export type Pose = {
  position: Vector3;
  tilt: number;
  turn: number;
  scale: number;
  /** 0 is black, 1 is fully lit */
  light: number;
};

export const makePose = (): Pose => ({ position: new Vector3(), tilt: 0, turn: 0, scale: 1, light: 1 });

/** Keeps a place on the endless loop between 0 and 1. */
export const wrap = (n: number) => ((n % 1) + 1) % 1;

/**
 * Where a card is at place `u` on the loop.
 * Cards enter black at u = 0 and have left the screen at u = 1, so the jump back is never seen.
 */
export function cardPose(u: number, out: Pose): Pose {
  path.getPoint(u, out.position);
  out.tilt = lerp(0.5, -0.85, smoothstep(u, 0, 0.9));
  out.turn = lerp(0.55, -0.5, u);
  out.scale = smoothstep(u, 0.01, 0.06);
  out.light = smoothstep(u, 0.02, 0.28);
  return out;
}
