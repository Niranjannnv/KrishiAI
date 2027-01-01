/** The crops seen inside the water drop, one after the other. */
export const PHOTOS = ["golden", "tomato", "banana", "chilli", "tea"];

export const SHOW = 5; // seconds for one photo
export const FADE = 1.4; // the last part of that, when the next one comes in

/** Which photo is inside the drop, which one follows, and how far that one has come (0 to 1). */
export function photoAt(seconds: number) {
  const turn = Math.floor(seconds / SHOW);
  return {
    now: turn % PHOTOS.length,
    next: (turn + 1) % PHOTOS.length,
    fade: Math.max(0, (seconds - turn * SHOW - (SHOW - FADE)) / FADE),
  };
}

export const HALF = 2.2128; // half the height of the screen, in the shader's units, at the depth of the drop
const CARD = 440; // the sign-in card and its margin on laptops, in px
const WIDE = 1024; // from here on the card stands on the left
const PAGE = 1600; // the page gets no wider than this

/** Where the drop floats and how big it is: beside the card on laptops, behind its top edge on phones. */
export function placeDrop(width: number, height: number) {
  const unit = (2 * HALF) / height; // one px
  if (width < WIDE) {
    const scale = Math.min(0.8, (width * unit) / 3.5);
    return { x: 0, y: HALF - 1.55 * scale - 0.25, scale };
  }
  const left = Math.max(0, (width - PAGE) / 2) + CARD;
  return { x: (left / 2) * unit, y: 0, scale: Math.min(1, ((width - left) * unit) / 4) };
}
