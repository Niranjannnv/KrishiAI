import {
  DirectionalLight,
  ExtrudeGeometry,
  Group,
  LinearFilter,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  PerspectiveCamera,
  PMREMGenerator,
  Scene,
  Shape,
  ShapeGeometry,
  SRGBColorSpace,
  TextureLoader,
  WebGLRenderer,
} from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { addFrameJob, requestFrame } from "./lib/frame";

const CARD = { width: 1.8, height: 2.4, radius: 0.16, border: 0.07, depth: 0.07 };
const OPEN_MS = 900;

function roundedRect(width, height, radius) {
  const [x, y] = [-width / 2, -height / 2];
  const s = new Shape();
  s.moveTo(x + radius, y);
  s.lineTo(x + width - radius, y);
  s.absarc(x + width - radius, y + radius, radius, -Math.PI / 2, 0);
  s.lineTo(x + width, y + height - radius);
  s.absarc(x + width - radius, y + height - radius, radius, 0, Math.PI / 2);
  s.lineTo(x + radius, y + height);
  s.absarc(x + radius, y + height - radius, radius, Math.PI / 2, Math.PI);
  s.lineTo(x, y + radius);
  s.absarc(x + radius, y + radius, radius, Math.PI, Math.PI * 1.5);
  return s;
}

/** ShapeGeometry uses positions as texture coordinates, so scale them to 0..1. */
function pictureGeometry(width, height, radius) {
  const geometry = new ShapeGeometry(roundedRect(width, height, radius), 8);
  const uv = geometry.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / width + 0.5, uv.getY(i) / height + 0.5);
  return geometry;
}

/**
 * Draws the fan of glass cards inside `host`. It draws only while something moves and the fan is on
 * the screen. Throws when WebGL is missing; calls onLost when the browser takes WebGL away later.
 */
export async function startFan(host, pictures, onLost) {
  const renderer = new WebGLRenderer({ antialias: true, alpha: true });
  const loader = new TextureLoader();
  let textures;
  try {
    textures = await Promise.all(pictures.map((url) => loader.loadAsync(url)));
  } catch (err) {
    renderer.dispose();
    throw err;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

  const scene = new Scene();
  const camera = new PerspectiveCamera(28, 1, 0.1, 50);
  const room = new PMREMGenerator(renderer);
  const reflections = room.fromScene(new RoomEnvironment(), 0.04);
  room.dispose();
  scene.environment = reflections.texture;
  const light = new DirectionalLight(0xffffff, 1.2);
  light.position.set(-3, 4, 6);
  scene.add(light);

  const inner = [CARD.width - CARD.border * 2, CARD.height - CARD.border * 2, CARD.radius - CARD.border / 2];
  const bodyGeometry = new ExtrudeGeometry(roundedRect(CARD.width, CARD.height, CARD.radius), {
    depth: CARD.depth,
    bevelSize: 0.015,
    bevelThickness: 0.015,
    bevelSegments: 3,
    curveSegments: 10,
  });
  const faceGeometry = pictureGeometry(...inner);
  const rim = roundedRect(CARD.width + 0.03, CARD.height + 0.03, CARD.radius + 0.015);
  rim.holes.push(roundedRect(CARD.width, CARD.height, CARD.radius));
  const rimGeometry = new ShapeGeometry(rim, 10);

  const glass = new MeshPhysicalMaterial({
    color: 0xdcebe2,
    roughness: 0.12,
    clearcoat: 1,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
  });
  const highlight = new MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.75, depthWrite: false });

  const fan = new Group();
  const cards = textures.map((texture, i) => {
    texture.colorSpace = SRGBColorSpace;
    texture.minFilter = LinearFilter;
    texture.generateMipmaps = false;
    const card = new Group();
    const body = new Mesh(bodyGeometry, glass);
    const face = new Mesh(
      faceGeometry,
      // The picture lights itself, so it stays true to the real screen. The coat adds the reflections.
      new MeshPhysicalMaterial({
        color: 0x000000,
        emissive: 0xffffff,
        emissiveMap: texture,
        emissiveIntensity: 0.7,
        roughness: 0.6,
        clearcoat: 1,
        clearcoatRoughness: 0.18,
      })
    );
    face.position.z = CARD.depth + 0.02;
    const edge = new Mesh(rimGeometry, highlight);
    edge.position.z = CARD.depth;
    body.renderOrder = i * 2;
    edge.renderOrder = i * 2 + 1;
    card.add(body, face, edge);
    fan.add(card);
    return card;
  });
  scene.add(fan);

  const middle = (cards.length - 1) / 2;
  function spread(amount) {
    cards.forEach((card, i) => {
      const t = (i - middle) * amount;
      card.position.set(t * 0.82, -t * t * 0.09, i * 0.16);
      card.rotation.z = -t * 0.13;
    });
  }

  const pointer = { x: 0, y: 0 };
  const tilt = { x: 0, y: 0 };
  let visible = true;
  let openedAt = 0;

  function resize() {
    const { clientWidth: width, clientHeight: height } = host;
    if (!width || !height) return;
    renderer.setSize(width, height);
    camera.aspect = width / height;
    const tan = Math.tan((camera.fov * Math.PI) / 360);
    camera.position.z = Math.max(3.9 / (2 * tan), 5.9 / (2 * tan * camera.aspect)) + 0.6;
    camera.updateProjectionMatrix();
    requestFrame();
  }

  function draw(time) {
    if (!visible) return false;
    openedAt ||= time;
    const open = Math.min(1, (time - openedAt) / OPEN_MS);
    spread(1 - (1 - open) ** 4);
    tilt.x += (pointer.x - tilt.x) * 0.1;
    tilt.y += (pointer.y - tilt.y) * 0.1;
    fan.rotation.set(tilt.y * 0.12, -0.28 + tilt.x * 0.16, 0);
    renderer.render(scene, camera);
    renderer.domElement.classList.add("ready");
    return open < 1 || Math.abs(pointer.x - tilt.x) + Math.abs(pointer.y - tilt.y) > 0.002;
  }

  function onPointerMove(event) {
    if (event.pointerType !== "mouse" || !visible) return;
    pointer.x = (event.clientX / window.innerWidth) * 2 - 1;
    pointer.y = (event.clientY / window.innerHeight) * 2 - 1;
    requestFrame();
  }

  const onScreen = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible) requestFrame();
  });
  const onSize = new ResizeObserver(resize);

  host.append(renderer.domElement);
  resize();
  const removeJob = addFrameJob(draw);
  onScreen.observe(host);
  onSize.observe(host);
  window.addEventListener("pointermove", onPointerMove, { passive: true });
  renderer.domElement.addEventListener("webglcontextlost", onLost);

  return function stop() {
    removeJob();
    onScreen.disconnect();
    onSize.disconnect();
    window.removeEventListener("pointermove", onPointerMove);
    renderer.domElement.removeEventListener("webglcontextlost", onLost);
    cards.forEach((card) => card.children[1].material.dispose());
    textures.forEach((texture) => texture.dispose());
    [bodyGeometry, faceGeometry, rimGeometry, glass, highlight, reflections].forEach((part) => part.dispose());
    renderer.dispose();
    renderer.domElement.remove();
  };
}
