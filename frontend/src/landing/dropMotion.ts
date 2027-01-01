/** How the water moves. Springs, gravity and falling drops, in the drop's own units: its radius is about 1.4. */

const RADIUS = 1.4;
const GRAVITY = 9;
const STEP = 1 / 120;
const TOP = 4.2; // above the screen

export function makeMotion() {
  return {
    x: 0,
    y: TOP, // the big drop falls in when the page opens
    speedX: 0,
    speedY: 0,
    landed: false,
    stretch: 1, // above 1 it is tall, below 1 it is flat
    stretchSpeed: 0,
    spread: 0, // how far the small drops have flown out of the big one
    spreadSpeed: 0,
    hit: [0, 1, 0] as [number, number, number], // where the last ripple began
    ripple: 0, // how strong it still is
    age: 0, // seconds since it began
    drip: { x: 0.3, y: TOP, speed: 0, size: 0, wait: 2.2 },
    left: 0, // time not used yet
  };
}
export type Motion = ReturnType<typeof makeMotion>;

/** Something touches the surface at this place, seen from the middle of the big drop. */
export function touchWater(m: Motion, x: number, y: number, power: number) {
  const length = Math.hypot(x, y);
  const near = Math.min(1, length / RADIUS);
  m.hit = length > 0.001 ? [(x / length) * near, (y / length) * near, Math.sqrt(1 - near * near)] : [0, 0, 1];
  m.ripple = Math.min(1, m.ripple * 0.5 + power);
  m.age = 0;
  m.stretchSpeed -= power * 1.6;
}

function tick(m: Motion, pull: { x: number; y: number }, dripping: number) {
  if (!m.landed) {
    m.speedY -= GRAVITY * 2.2 * STEP;
    if (m.y + m.speedY * STEP <= 0) {
      m.landed = true;
      touchWater(m, 0, -RADIUS, 1);
      m.stretchSpeed = -6.5;
      m.spreadSpeed = 5;
      m.speedY *= 0.25;
    }
  } else {
    // Surface tension holds the big drop in its place, the pointer pulls a little
    m.speedX += ((pull.x - m.x) * 38 - m.speedX * 3.2) * STEP;
    m.speedY += ((pull.y - m.y) * 38 - m.speedY * 3.2) * STEP;
    m.spreadSpeed += ((1 - m.spread) * 14 - m.spreadSpeed * 3.4) * STEP;
  }
  m.x += m.speedX * STEP;
  m.y += m.speedY * STEP;
  m.spread += m.spreadSpeed * STEP;

  // A drop that moves fast gets long, then swings back
  const rest = 1 + Math.min(0.22, Math.abs(m.speedY) * 0.03) - Math.min(0.12, Math.abs(m.speedX) * 0.05);
  m.stretchSpeed += ((rest - m.stretch) * 130 - m.stretchSpeed * 3) * STEP;
  m.stretch = Math.min(1.35, Math.max(0.72, m.stretch + m.stretchSpeed * STEP));

  m.age += STEP;
  m.ripple *= 1 - 1.5 * STEP;

  const { drip } = m;
  drip.wait -= STEP;
  if (drip.wait > 0 || !m.landed) return;
  drip.size = dripping;
  drip.speed -= GRAVITY * STEP;
  drip.y += drip.speed * STEP;
  const surface = m.y + Math.sqrt(Math.max(0, RADIUS * RADIUS - (drip.x - m.x) ** 2)) * m.stretch;
  if (drip.y < surface - dripping * 0.6) {
    touchWater(m, drip.x - m.x, surface - m.y, 0.85);
    m.speedY -= 1.1;
    Object.assign(drip, { x: -drip.x * 1.1 > 0.7 ? 0.25 : -drip.x * 1.1, y: TOP, speed: 0, size: 0, wait: 2.6 });
  }
}

export function move(m: Motion, seconds: number, pull = { x: 0, y: 0 }, dripping = 0.2) {
  m.left += Math.min(0.1, seconds);
  for (; m.left >= STEP; m.left -= STEP) tick(m, pull, dripping);
}
