import { Color, ExtrudeGeometry, MeshBasicMaterial, MeshPhysicalMaterial, Shape, ShapeGeometry, type Texture } from "three";

const NIGHT = new Color("#0b0909");

export const CARD = { width: 1.6, height: 2.4, radius: 0.15, depth: 0.075, border: 0.035 };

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

  const ring = roundedRect(width + 0.02, height + 0.02, radius + 0.01);
  ring.holes.push(roundedRect(width - 0.012, height - 0.012, radius - 0.006));
  const rim = new ShapeGeometry(ring, 8);
  rim.translate(0, 0, depth + 0.014);
  return { body, face, rim };
}

/** Each card has its own copies, because each one is lit by its place on the curve. */
export function makeMaterials(picture: Texture) {
  // Glass without real transmission: see-through, shiny, and brighter where it turns away from the eye
  const body = new MeshPhysicalMaterial({
    color: "#cfd2ff",
    roughness: 0.08,
    clearcoat: 1,
    clearcoatRoughness: 0.05,
    transparent: true,
    opacity: 0.5,
    depthWrite: false,
  });
  body.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <opaque_fragment>",
      `float rimLight = pow(1.0 - abs(dot(normal, normalize(vViewPosition))), 2.5);
       outgoingLight += vec3(0.68, 0.7, 1.0) * rimLight * 0.9;
       #include <opaque_fragment>`
    );
  };
  const face = new MeshPhysicalMaterial({
    map: picture,
    roughness: 0.5,
    clearcoat: 1,
    clearcoatRoughness: 0.12,
  });
  const rim = new MeshBasicMaterial({ color: "#e6e4ff", transparent: true, depthWrite: false });
  return { body, face, rim };
}

export type CardMaterials = ReturnType<typeof makeMaterials>;

export function setLight(materials: CardMaterials, light: number) {
  materials.face.color.setScalar(light);
  materials.face.emissive.copy(NIGHT).multiplyScalar(1 - light); // fades into the page, not to pure black
  // Never exactly 0: that would make the browser rebuild the material
  materials.face.clearcoat = 0.001 + light * 0.4;
  materials.face.specularIntensity = light * 0.5;
  materials.body.opacity = light * 0.5;
  materials.rim.opacity = light * 0.8;
}
