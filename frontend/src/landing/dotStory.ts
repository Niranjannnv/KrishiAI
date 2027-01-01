/** The dots on the sign-in page tell one story, again and again. Times are in seconds. */
export const SCENES = [
  { shape: "leaf", hold: 6.4, captions: ["Scan a leaf", "Treat it early"] },
  { shape: "rain", hold: 4, captions: ["Watch the rain"] },
  { shape: "rice", hold: 4, captions: ["Grow strong rice"] },
  { shape: "palm", hold: 4, captions: ["Keep palms healthy"] },
] as const;

export const FLY = 1.9; // the dots fly to the next shape
const SCAN = { start: 0.5, time: 2.6 };

const LOOP = SCENES.reduce((sum, scene) => sum + FLY + scene.hold, 0);

export type Moment = {
  scene: number;
  /** 0 to 1 while the dots fly here from the scene before, then 1 */
  fly: number;
  /** How far down the scan line is: below 0 it has not started, above 1 it is done. Only for the leaf. */
  scan: number;
  caption: string;
};

export function momentAt(seconds: number): Moment {
  let t = ((seconds % LOOP) + LOOP) % LOOP;
  let scene = 0;
  while (t >= FLY + SCENES[scene].hold) {
    t -= FLY + SCENES[scene].hold;
    scene++;
  }
  const scan = scene === 0 ? (t - FLY - SCAN.start) / SCAN.time : -1;
  const { captions } = SCENES[scene];
  return { scene, fly: Math.min(1, t / FLY), scan, caption: captions[scan > 1 ? captions.length - 1 : 0] };
}
