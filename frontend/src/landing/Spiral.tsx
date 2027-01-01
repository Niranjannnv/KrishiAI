import { Environment, Lightformer, PerformanceMonitor } from "@react-three/drei";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import { MathUtils, type Group, type Texture } from "three";
import { content } from "./content";
import { motion } from "./motion";
import { cardPose, makePose, wrap } from "./spiral";
import { makeCardTexture } from "./cardTexture";
import { makeGeometry, makeMaterials, setLight } from "./glass";

const IDLE_SPEED = 0.012; // loops per second
const MAX_TILT = MathUtils.degToRad(3);

type Props = { count: number; parallax: boolean; still: boolean; active: boolean; onReady: () => void; onProgress?: (part: number) => void };

const nextFrame = () => new Promise<number>((done) => requestAnimationFrame(done));

function Cards({ textures, count, parallax, still, onReady, onProgress }: { textures: Texture[] } & Omit<Props, "active">) {
  const fan = useRef<Group>(null);
  const cards = useRef<(Group | null)[]>([]);
  const travel = useRef(0);
  const pointer = useRef({ x: 0, y: 0 });
  const { viewport, size, gl, scene, camera } = useThree();

  const geometry = useMemo(makeGeometry, []);
  const materials = useMemo(
    () => Array.from({ length: count }, (_, i) => makeMaterials(textures[i % textures.length])),
    [count, textures]
  );
  useEffect(() => () => Object.values(geometry).forEach((g) => g.dispose()), [geometry]);
  useEffect(
    () => () => materials.forEach((m) => Object.values(m).forEach((part) => part.dispose())),
    [materials]
  );

  // Do the heavy work now, while nobody sees it: send the pictures to the graphics card, build the glass, and draw the
  // open fan until the frames are steady. Without this, the first real drawing stops the page for a moment.
  useEffect(() => {
    let gone = false;
    (async () => {
      for (let i = 0; i < textures.length && !gone; i++) {
        gl.initTexture(textures[i]);
        onProgress?.(0.6 + (0.3 * (i + 1)) / textures.length);
        await nextFrame();
      }
      if (gone) return;
      await gl.compileAsync(scene, camera).catch(() => null);
      motion.spread = 1;
      const limit = performance.now() + 2500;
      let last = await nextFrame();
      for (let steady = 0; steady < 8 && last < limit && !gone; ) {
        const now = await nextFrame();
        steady = now - last < 40 ? steady + 1 : 0;
        last = now;
      }
      if (gone) return;
      if (!still) {
        motion.spread = 0;
        await nextFrame();
        await nextFrame();
      }
      onReady();
    })();
    return () => void (gone = true);
  }, [textures]);

  useEffect(() => {
    if (!parallax) return;
    const follow = (e: PointerEvent) => {
      pointer.current.x = (e.clientX / window.innerWidth) * 2 - 1;
      pointer.current.y = (e.clientY / window.innerHeight) * 2 - 1;
    };
    window.addEventListener("pointermove", follow, { passive: true });
    return () => window.removeEventListener("pointermove", follow);
  }, [parallax]);

  const pose = useMemo(makePose, []);
  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05); // a slow frame must not become a jump
    if (!still) travel.current += dt * IDLE_SPEED * motion.speed;
    const spread = still ? 1 : motion.spread;
    for (let i = 0; i < count; i++) {
      const card = cards.current[i];
      if (!card) continue;
      cardPose(wrap(i / count + travel.current + motion.scrollTravel), spread, pose);
      card.position.copy(pose.position);
      card.rotation.set(0, pose.turn, pose.tilt);
      card.scale.setScalar(pose.scale);
      card.visible = pose.scale > 0.001;
      setLight(materials[i], pose.light);
    }
    if (fan.current) {
      fan.current.rotation.y = MathUtils.damp(fan.current.rotation.y, pointer.current.x * MAX_TILT, 4, dt);
      fan.current.rotation.x = MathUtils.damp(fan.current.rotation.x, pointer.current.y * MAX_TILT, 4, dt);
    }
  });

  // The curve is drawn for a 16:10 screen. Keep it on the right when the screen is wider or narrower.
  const portrait = size.width < size.height * 1.15;
  const scale = portrait ? Math.min(1, viewport.width / 7.2) : 1;
  const x = portrait ? -1.5 * scale : (viewport.width - 10.1) / 2;

  return (
    <group position={[x, portrait ? 0.4 : 0, 0]} scale={scale}>
      <group ref={fan}>
        {materials.map((m, i) => (
          <group key={i} ref={(el) => void (cards.current[i] = el)}>
            <mesh geometry={geometry.body} material={m.body} />
            <mesh geometry={geometry.face} material={m.face} />
            <mesh geometry={geometry.rim} material={m.rim} />
          </group>
        ))}
      </group>
    </group>
  );
}

export default function Spiral({ count, parallax, still, active, onReady, onProgress }: Props) {
  const [textures, setTextures] = useState<Texture[] | null>(null);
  const [sharpness, setSharpness] = useState(count < 24 ? 1.5 : 1.75); // Phones draw fewer pixels
  const [watch, setWatch] = useState(false);

  useEffect(() => {
    let gone = false;
    let made: Texture[] = [];
    let done = 0;
    const font = "Geist, sans-serif";
    document.fonts
      .load(`500 34px ${font}`)
      .catch(() => null)
      .then(() => Promise.all(content.cards.slice(0, count).map(async (title, i) => {
          const texture = await makeCardTexture(i, title, font);
          onProgress?.((0.6 * ++done) / count);
          return texture;
        })))
      .then((all) => {
        made = all;
        if (gone) return made.forEach((t) => t.dispose());
        setTextures(all);
      });
    return () => {
      gone = true;
      made.forEach((t) => t.dispose());
    };
  }, []);

  return (
    <Canvas
      dpr={[1, sharpness]}
      flat
      frameloop={still ? "demand" : active ? "always" : "never"}
      camera={{ fov: 35, position: [0, 0, 10], near: 0.1, far: 40 }}
      gl={{ alpha: true, antialias: true, powerPreference: "high-performance" }}
    >
      {/* On a slow computer, draw fewer pixels instead of fewer frames. Not during the intro: a change makes a short stop. */}
      {watch && !still && (
        <PerformanceMonitor onDecline={() => setSharpness((now) => Math.max(1, now - 0.375))} flipflops={3} />
      )}
      <Environment frames={1} resolution={128}>
        <Lightformer form="rect" intensity={3} position={[0, 4, 6]} scale={[10, 2, 1]} color="#ffffff" />
        <Lightformer form="rect" intensity={2.5} position={[-6, 0, 4]} scale={[2, 8, 1]} color="#dcd6ff" />
        <Lightformer form="rect" intensity={2} position={[6, -2, 5]} scale={[3, 6, 1]} color="#ffffff" />
        <Lightformer form="circle" intensity={1.5} position={[0, 0, 10]} scale={6} color="#f4f0ff" />
      </Environment>
      <ambientLight intensity={1.6} />
      {textures && (
        <Cards
          textures={textures}
          count={count}
          parallax={parallax}
          still={still}
          onProgress={onProgress}
          onReady={() => {
            onReady();
            setTimeout(() => setWatch(true), 5000);
          }}
        />
      )}
    </Canvas>
  );
}
