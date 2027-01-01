import { Color, ExtrudeGeometry, MeshBasicMaterial, ShaderMaterial, Shape, ShapeGeometry, type Texture } from "three";

const NIGHT = new Color("#0b0909");

export const CARD = { width: 1.6, height: 2.4, radius: 0.17, depth: 0.09, border: 0.075 };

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
  const body = new ExtrudeGeometry(roundedRect(width - 0.06, height - 0.06, radius - 0.03), {
    depth,
    bevelSize: 0.03,
    bevelThickness: 0.03,
    bevelSegments: 4,
    curveSegments: 8,
  });

  const [w, h] = [width - border * 2, height - border * 2];
  const face = new ShapeGeometry(roundedRect(w, h, radius - border), 8);
  const uv = face.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / w + 0.5, uv.getY(i) / h + 0.5);
  face.translate(0, 0, depth + 0.032);
  return { body, face };
}

/**
 * A clear photo inside a thick glass box. The glass takes its color from the photo's edge next to it, like real glass,
 * and has bright lines where it is round. The photo itself has no glass or light over it, so it never looks grey.
 */
const vertexShader = `
  varying vec3 vPlace;
  varying vec3 vFlat;
  varying vec3 vNormal;
  varying vec3 vView;
  void main() {
    vec4 seen = modelViewMatrix * vec4(position, 1.0);
    vPlace = position;
    vFlat = normal;
    vNormal = normalize(normalMatrix * normal);
    vView = -seen.xyz;
    gl_Position = projectionMatrix * seen;
  }`;

const fragmentShader = `
  uniform sampler2D map;
  uniform float light;
  uniform vec3 night;
  varying vec3 vPlace;
  varying vec3 vFlat;
  varying vec3 vNormal;
  varying vec3 vView;

  const vec2 SIZE = vec2(${CARD.width.toFixed(3)}, ${CARD.height.toFixed(3)});
  const float BORDER = ${CARD.border.toFixed(3)};

  // How far inside the box's outline a point is
  float inside(vec2 p) {
    vec2 q = abs(p) - SIZE * 0.5 + ${CARD.radius.toFixed(3)};
    return ${CARD.radius.toFixed(3)} - length(max(q, 0.0)) - min(max(q.x, q.y), 0.0);
  }
  float line(float at, float where, float width) {
    float soft = fwidth(at);
    return 1.0 - smoothstep(width, width + soft * 1.5, abs(at - where));
  }

  void main() {
    vec3 n = normalize(vNormal);
    vec3 v = normalize(vView);
    vec3 r = reflect(-v, n);
    float turned = pow(1.0 - abs(dot(n, v)), 2.0);

    // The photo, bent: a point in the glass shows the photo a little further in
    vec2 inner = SIZE - BORDER * 2.0;
    vec2 uv = clamp(vPlace.xy * (1.0 - 0.16 * smoothstep(0.0, 1.0, abs(vPlace.xy) / SIZE)) / inner + 0.5, 0.015, 0.985);
    vec3 photo = texture2D(map, uv, 3.0).rgb;

    float depth = inside(vPlace.xy);
    float front = step(0.5, vFlat.z);
    float lamp = smoothstep(0.35, 0.95, r.y) + 0.45 * smoothstep(0.5, 1.0, -r.x);
    float lines = front * (line(depth, BORDER - 0.006, 0.004) * 0.55 + line(depth, BORDER * 0.42, 0.003) * 0.3);
    vec3 silver = vec3(0.62, 0.66, 0.74);

    vec3 color = photo * 0.85 + silver * (0.07 + turned * 0.35 + lamp * 0.5 + lines);
    float alpha = clamp(0.5 + turned * 0.35 + lamp * 0.4 + lines, 0.0, 0.96);
    gl_FragColor = vec4(mix(night, color, light), alpha * smoothstep(0.0, 0.25, light));
    #include <colorspace_fragment>
  }`;

/** Each card has its own copies, because the far ones are darker. */
export function makeMaterials(picture: Texture) {
  return {
    glass: new ShaderMaterial({
      vertexShader,
      fragmentShader,
      uniforms: { map: { value: picture }, light: { value: 1 }, night: { value: NIGHT } },
      transparent: true,
      depthWrite: false,
    }),
    face: new MeshBasicMaterial({ map: picture }),
  };
}

export type CardMaterials = ReturnType<typeof makeMaterials>;

export function setLight({ glass, face }: CardMaterials, light: number) {
  glass.uniforms.light.value = light;
  face.color.setScalar(light);
}
