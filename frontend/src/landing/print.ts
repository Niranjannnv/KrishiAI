import { Color, ExtrudeGeometry, MeshBasicMaterial, Shape, ShapeGeometry, type Texture } from "three";

const NIGHT = new Color("#0b0909");
const PAPER = new Color("#ffffff");
const EDGE = new Color("#a79fc0");

export const CARD = { width: 1.6, height: 2.4, radius: 0.15, depth: 0.05, border: 0.05 };

function roundedRect(width: number, height: number, r: number) {
  const x = width / 2;
  const y = height / 2;
  const shape = new Shape();
  shape.moveTo(-x + r, -y);
  shape.lineTo(x - r, -y).absarc(x - r, -y + r, r, -Math.PI / 2, 0, false);
  shape.lineTo(x, y - r).absarc(x - r, y - r, r, 0, Math.PI / 2, false);
  shape.lineTo(-x + r, y).absarc(-x + r, y - r, r, Math.PI / 2, Math.PI, false);
  shape.lineTo(-x, -y + r).absarc(-x + r, -y + r, r, Math.PI, Math.PI * 1.5, false);
  return shape;
}

/** Made once and shared by every card. */
export function makeGeometry() {
  const { width, height, radius, depth, border } = CARD;
  const body = new ExtrudeGeometry(roundedRect(width, height, radius), {
    depth,
    bevelSize: 0.012,
    bevelThickness: 0.012,
    bevelSegments: 2,
    curveSegments: 8,
  });

  const [w, h] = [width - border * 2, height - border * 2];
  const face = new ShapeGeometry(roundedRect(w, h, radius - border), 8);
  const uv = face.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / w + 0.5, uv.getY(i) / h + 0.5);
  face.translate(0, 0, depth + 0.016);
  return { body, face };
}

/**
 * A solid photo print: white paper, a darker edge, and the picture in its own colors.
 * No lights, so nothing makes the picture grey. Each card has its own copies, because the far ones are darker.
 */
export function makeMaterials(picture: Texture) {
  return {
    paper: new MeshBasicMaterial(),
    edge: new MeshBasicMaterial(),
    face: new MeshBasicMaterial({ map: picture }),
  };
}

export type CardMaterials = ReturnType<typeof makeMaterials>;

export function setLight({ paper, edge, face }: CardMaterials, light: number) {
  paper.color.lerpColors(NIGHT, PAPER, light);
  edge.color.lerpColors(NIGHT, EDGE, light);
  face.color.setScalar(light);
}
