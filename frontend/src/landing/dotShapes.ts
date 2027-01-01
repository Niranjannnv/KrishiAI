/** Each shape is drawn very small. Every pixel of the small drawing becomes one dot. */
export const GRID = 64;

export type Dot = {
  x: number; // -0.5 to 0.5, and the same for y
  y: number;
  color: [number, number, number];
  /** The color before the leaf is treated */
  sick?: [number, number, number];
  /** A raindrop, which shines from top to bottom */
  rain?: boolean;
};

type Draw = (ctx: CanvasRenderingContext2D) => void;

function pixels(draw: Draw) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = GRID;
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  draw(ctx);
  return ctx.getImageData(0, 0, GRID, GRID).data;
}

function dots(draw: Draw, more?: (i: number) => Partial<Dot>): Dot[] {
  const data = pixels(draw);
  const found: Dot[] = [];
  for (let i = 0; i < GRID * GRID; i++) {
    if (data[i * 4 + 3] < 130) continue;
    found.push({
      x: ((i % GRID) + 0.5) / GRID - 0.5,
      y: (Math.floor(i / GRID) + 0.5) / GRID - 0.5,
      color: [data[i * 4], data[i * 4 + 1], data[i * 4 + 2]],
      ...more?.(i),
    });
  }
  return found;
}

function line(ctx: CanvasRenderingContext2D, color: string, width: number, path: string) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke(new Path2D(path));
}

function shade(ctx: CanvasRenderingContext2D, from: string, to: string) {
  const fill = ctx.createLinearGradient(8, 60, 58, 4);
  fill.addColorStop(0, from);
  fill.addColorStop(1, to);
  return fill;
}

const LEAF = new Path2D("M13 52C0 28 20 11 62 2C56 36 42 64 13 52Z");

function leaf(): Dot[] {
  const spots = pixels((ctx) => {
    ctx.clip(LEAF);
    const spot = (x: number, y: number, r: number) => {
      for (const [size, color] of [[r, "#e0a13c"], [r * 0.66, "#a8501f"], [r * 0.3, "#5a2412"]] as const) {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.ellipse(x, y, size * 1.15, size, -0.8, 0, 7);
        ctx.fill();
      }
    };
    spot(27, 24, 6.5);
    spot(44, 33, 5);
    spot(23, 43, 4.2);
    spot(48, 15, 3.6);
    spot(36, 50, 3);
  });
  return dots(
    (ctx) => {
      ctx.fillStyle = shade(ctx, "#1f8f3f", "#a5e65a");
      ctx.fill(LEAF);
      // The veins are left empty, so they show as dark lines
      ctx.globalCompositeOperation = "destination-out";
      line(ctx, "#000", 1.5, "M12 53C26 38 40 22 54 9");
      for (const vein of ["M22 42L16 27", "M31 32L27 15", "M41 22L40 9", "M24 40L42 52", "M34 29L52 38", "M44 18L58 23"])
        line(ctx, "#000", 1.1, vein);
      ctx.globalCompositeOperation = "source-over";
      line(ctx, "#5fb84a", 2.2, "M13 52L4 61");
    },
    (i) => (spots[i * 4 + 3] > 130 ? { sick: [spots[i * 4], spots[i * 4 + 1], spots[i * 4 + 2]] } : {})
  );
}

function rain(): Dot[] {
  const cloud = dots((ctx) => {
    ctx.fillStyle = "#ffc845";
    ctx.beginPath();
    ctx.arc(45, 15, 8, 0, 7);
    ctx.fill();
    for (const ray of ["M45 1V4", "M55 5L53 7", "M60 15H57", "M56 26L54 24", "M35 5L37 7"]) line(ctx, "#ffc845", 1.6, ray);
    const fill = ctx.createLinearGradient(0, 12, 0, 38);
    fill.addColorStop(0, "#ffffff");
    fill.addColorStop(1, "#a99be0");
    for (const [style, grow] of [["#0b0909", 1.6], [fill, 0]] as const) {
      ctx.globalCompositeOperation = grow ? "destination-out" : "source-over"; // a dark gap between sun and cloud
      ctx.fillStyle = style;
      for (const [x, y, r] of [[17, 29, 9], [29, 22, 12], [43, 28, 9.5]]) {
        ctx.beginPath();
        ctx.arc(x, y, r + grow, 0, 7);
        ctx.fill();
      }
      ctx.fillRect(16 - grow, 28 - grow, 28 + grow * 2, 10 + grow * 2);
    }
  });
  const drops = dots(
    (ctx) => {
      for (const [x, y] of [[14, 43], [24, 46], [34, 43], [44, 46], [18, 54], [28, 57], [38, 54]])
        line(ctx, "#b9a7ff", 2, `M${x} ${y}L${x - 2} ${y + 5}`);
    },
    () => ({ rain: true })
  );
  return [...cloud, ...drops];
}

function rice(): Dot[] {
  return dots((ctx) => {
    for (const blade of ["M30 62C26 44 16 32 5 28", "M33 62C38 46 48 38 60 37", "M31 62C30 48 26 40 20 46"]) line(ctx, "#3f9f3c", 2.4, blade);
    for (const [stem, grains] of [
      ["M31 62C31 36 27 14 12 8", [[27, 24], [24, 17], [19, 12], [13, 8.5], [8, 9], [5, 13]]],
      ["M32 62C33 34 36 12 47 5", [[35, 26], [37, 18], [41, 11], [47, 6], [53, 6], [57, 10], [59, 15]]],
      ["M33 62C36 44 42 30 52 24", [[42, 34], [47, 28], [53, 24.5], [58, 26], [61, 30]]],
    ] as const) {
      line(ctx, "#7cb342", 1.6, stem);
      for (const [x, y] of grains) {
        for (const side of [-1, 1]) {
          ctx.fillStyle = side < 0 ? "#ffd75e" : "#e8a52e";
          ctx.beginPath();
          ctx.ellipse(x + side * 1.9, y + side * 1.3 + 1, 1.5, 2.8, side * 0.5, 0, 7);
          ctx.fill();
        }
      }
    }
  });
}

function palm(): Dot[] {
  return dots((ctx) => {
    line(ctx, "#a8754a", 4.4, "M26 62C27 46 30 34 35 22");
    ctx.globalCompositeOperation = "destination-out";
    for (const y of [28, 33, 38, 43, 48, 53, 58]) line(ctx, "#000", 0.9, `M22 ${y}H40`);
    ctx.globalCompositeOperation = "source-over";
    const fronds = [
      ["M35 20C26 10 14 10 5 19", "#2f9a45"],
      ["M35 20C24 18 14 24 9 35", "#57b947"],
      ["M35 20C32 10 25 4 16 2", "#7ed957"],
      ["M35 20C40 9 48 4 57 5", "#7ed957"],
      ["M35 20C45 11 56 13 62 23", "#2f9a45"],
      ["M35 20C46 19 54 26 57 37", "#57b947"],
    ];
    for (const [path, color] of fronds) line(ctx, color, 4, path);
    for (const [x, y] of [[31, 25], [38, 26], [34.5, 29]]) {
      ctx.fillStyle = "#ffb347";
      ctx.beginPath();
      ctx.arc(x, y, 2.5, 0, 7);
      ctx.fill();
    }
  });
}

export const makeShapes = () => ({ leaf: leaf(), rain: rain(), rice: rice(), palm: palm() });
