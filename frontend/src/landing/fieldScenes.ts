/** The photos behind the sign-in card. Each one has a small picture beside it, `-motion`, that says what may move. */
export const SCENES = [
  { photo: "kerala-hero", sun: [0.5, 0.36], rain: 0, zoomAt: [0.5, 0.5] },
  { photo: "golden", sun: [0.95, 0.02], rain: 0, zoomAt: [0.4, 0.6] },
  { photo: "rain", sun: [0.62, 0.1], rain: 1, zoomAt: [0.5, 0.3] },
] as const;

export const SHOW = 9; // seconds for one photo
export const FADE = 1.8; // the last part of that, when the next one comes in

/** Which photo is on the screen, how long it has been there, and how far the next one has come (0 to 1). */
export function sceneAt(seconds: number) {
  const turn = Math.floor(seconds / SHOW);
  const age = seconds - turn * SHOW;
  return {
    now: turn % SCENES.length,
    next: (turn + 1) % SCENES.length,
    age: age + (turn > 0 ? FADE : 0), // it was already there while it faded in
    fade: Math.max(0, (age - (SHOW - FADE)) / FADE),
  };
}
