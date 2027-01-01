export const clamp01 = (n) => Math.min(1, Math.max(0, n));

/**
 * 0 is night and 1 is day. It starts only after the last hero text has left the top of the screen,
 * and ends before the next section comes in, so no text ever sits on a half-changed background.
 */
export function dayAmount(scrollY, textBottom, heroEnd, screenHeight) {
  const end = heroEnd - screenHeight;
  return clamp01((scrollY - textBottom) / Math.max(1, end - textBottom));
}

/** Which of `count` steps shows while the pinned section scrolls by one screen. */
export function activeStep(scrollY, sectionTop, pinnedDistance, count) {
  if (pinnedDistance <= 0) return 0;
  return Math.min(count - 1, Math.floor(clamp01((scrollY - sectionTop) / pinnedDistance) * count));
}
