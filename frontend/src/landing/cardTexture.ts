import { CanvasTexture, SRGBColorSpace } from "three";

const WIDTH = 512;
const HEIGHT = 768;
const STRIP = 104;

function loadPicture(url: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

/** Used for any picture that is missing from public/cards */
function drawPlaceholder(ctx: CanvasRenderingContext2D, index: number) {
  const hue = (index * 47) % 360;
  const gradient = ctx.createLinearGradient(0, 0, WIDTH, HEIGHT);
  gradient.addColorStop(0, `hsl(${hue} 85% 68%)`);
  gradient.addColorStop(0.55, `hsl(${hue + 45} 80% 52%)`);
  gradient.addColorStop(1, `hsl(${hue + 95} 75% 30%)`);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
}

/** The card's front: the picture, with a frosted strip and a small title painted into it. */
export async function makeCardTexture(index: number, title: string, font: string) {
  const picture = await loadPicture(`/cards/${String(index + 1).padStart(2, "0")}.webp`);
  const canvas = document.createElement("canvas");
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const ctx = canvas.getContext("2d")!;
  if (picture) ctx.drawImage(picture, 0, 0, WIDTH, HEIGHT);
  else drawPlaceholder(ctx, index);

  // Shrinking and growing the strip blurs it in every browser
  const small = document.createElement("canvas");
  small.width = 16;
  small.height = 4;
  small.getContext("2d")!.drawImage(canvas, 0, HEIGHT - STRIP, WIDTH, STRIP, 0, 0, 16, 4);
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(small, 0, HEIGHT - STRIP, WIDTH, STRIP);
  ctx.fillStyle = "rgba(240, 238, 248, 0.72)";
  ctx.fillRect(0, HEIGHT - STRIP, WIDTH, STRIP);
  ctx.fillStyle = "#0b0909";
  ctx.font = `500 34px ${font}`;
  ctx.textBaseline = "middle";
  ctx.fillText(title, 36, HEIGHT - STRIP / 2);

  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}
