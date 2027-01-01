import { CanvasTexture, SRGBColorSpace } from "three";

const WIDTH = 512;
const HEIGHT = 768;
const SHADE = 220;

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

/** The card's front: the picture, a little richer in color, with its title at the foot. */
export async function makeCardTexture(index: number, title: string, font: string) {
  const picture = await loadPicture(`/cards/${String(index + 1).padStart(2, "0")}.webp`);
  const canvas = document.createElement("canvas");
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const ctx = canvas.getContext("2d")!;
  ctx.filter = "saturate(1.18) contrast(1.06)"; // Browsers without filters show the plain picture
  if (picture) ctx.drawImage(picture, 0, 0, WIDTH, HEIGHT);
  else drawPlaceholder(ctx, index);
  ctx.filter = "none";

  // Dark only at the foot, so the title is easy to read and the picture stays clear
  const shade = ctx.createLinearGradient(0, HEIGHT - SHADE, 0, HEIGHT);
  shade.addColorStop(0, "rgba(11, 9, 9, 0)");
  shade.addColorStop(1, "rgba(11, 9, 9, 0.8)");
  ctx.fillStyle = shade;
  ctx.fillRect(0, HEIGHT - SHADE, WIDTH, SHADE);
  ctx.fillStyle = "#ffffff";
  ctx.font = `600 42px ${font}`;
  ctx.textBaseline = "alphabetic";
  ctx.fillText(title, 36, HEIGHT - 40);

  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}
