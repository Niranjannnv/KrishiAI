const COVER = 440; // milliseconds
const SOFT = 0.22; // how long one square takes to grow, as a part of the whole
const LAVENDER = [185, 167, 255];
const NIGHT = [11, 9, 9];

const clamp = (n: number) => Math.min(1, Math.max(0, n));
let busy = false;

/**
 * Changes the page behind a wall of squares. They grow from the button that was pressed, `change` runs when nothing of
 * the old page can be seen, and then they shrink away in the same order.
 */
export async function pixelWipe(from: Element | null, change: () => void | Promise<void>) {
  if (busy) return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return change();
  busy = true;

  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  canvas.style.cssText = "position:fixed;inset:0;width:100%;height:100%;z-index:900;touch-action:none";
  document.body.append(canvas);
  const width = (canvas.width = canvas.clientWidth);
  const height = (canvas.height = canvas.clientHeight);
  const ctx = canvas.getContext("2d")!;

  const box = from?.getBoundingClientRect();
  const startX = box ? box.left + box.width / 2 : width / 2;
  const startY = box ? box.top + box.height / 2 : height / 2;
  const far = Math.hypot(Math.max(startX, width - startX), Math.max(startY, height - startY));
  const cell = Math.max(26, Math.ceil(width / 34));
  const squares: { x: number; y: number; wait: number }[] = [];
  for (let y = cell / 2; y < height + cell; y += cell)
    for (let x = cell / 2; x < width + cell; x += cell)
      squares.push({ x, y, wait: (Math.hypot(x - startX, y - startY) / far) * 0.5 + Math.random() * 0.12 });

  /** Each square is lavender while it changes its size, and dark when it is full */
  const play = (size: (k: number) => number) =>
    new Promise<void>((done) => {
      const begin = performance.now();
      const draw = (now: number) => {
        const p = (now - begin) / COVER;
        ctx.clearRect(0, 0, width, height);
        for (const { x, y, wait } of squares) {
          const full = size(clamp((p - wait) / SOFT));
          if (full <= 0) continue;
          // Dark comes a little after the square is full, and goes a little before it shrinks
          const dark = size(1) === 1 ? clamp((p - wait - SOFT) / 0.16) : 1 - clamp((p - wait) / (SOFT * 0.5));
          const [r, g, b] = LAVENDER.map((c, i) => Math.round(c + (NIGHT[i] - c) * dark));
          const side = full * (cell + 1);
          ctx.fillStyle = `rgb(${r}, ${g}, ${b})`;
          ctx.fillRect(x - side / 2, y - side / 2, side, side);
        }
        if (p < 1) requestAnimationFrame(draw);
        else done();
      };
      requestAnimationFrame(draw);
    });

  try {
    await play((k) => k);
    await change();
    await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
    await play((k) => 1 - k);
  } finally {
    canvas.remove();
    busy = false;
  }
}
