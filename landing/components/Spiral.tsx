"use client";

import { Environment, Lightformer, PerformanceMonitor } from "@react-three/drei";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import { MathUtils, type Group, type Texture } from "three";
import { content } from "@/lib/content";
import { motion } from "@/lib/motion";
import { cardPose, makePose, wrap } from "@/lib/spiral";
import { makeCardTexture } from "./cardTexture";
import { makeGeometry, makeMaterials, setLight } from "./glass";

const IDLE_SPEED = 0.012; // loops per second
const MAX_TILT = MathUtils.degToRad(3);

type Props = { count: number; parallax: boolean; still: boolean; active: boolean; onReady: () => void };

function Cards({ textures, count, parallax, still }: { textures: Texture[] } & Omit<Props, "active" | "onReady">) {
  const fan = useRef<Group>(null);
  const cards = useRef<(Group | null)[]>([]);
  const travel = useRef(0);
  const pointer = useRef({ x: 0, y: 0 });
  const { viewport, size } = useThree();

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

export default function Spiral({ count, parallax, still, active, onReady }: Props) {
  const [textures, setTextures] = useState<Texture[] | null>(null);
  const [sharpness, setSharpness] = useState(1.75);

  useEffect(() => {
    let gone = false;
    let made: Texture[] = [];
    const font = getComputedStyle(document.body).fontFamily;
    document.fonts
      .load(`500 34px ${font}`)
      .catch(() => null)
      .then(() => Promise.all(content.cards.map((title, i) => makeCardTexture(i, title, font))))
      .then((all) => {
        made = all;
        if (gone) return made.forEach((t) => t.dispose());
        setTextures(all);
        requestAnimationFrame(() => requestAnimationFrame(onReady));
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
      {/* On a slow computer, draw fewer pixels instead of fewer frames */}
      {textures && !still && (
        <PerformanceMonitor onDecline={() => setSharpness((now) => Math.max(1, now - 0.375))} flipflops={3} />
      )}
      <Environment frames={1} resolution={128}>
        <Lightformer form="rect" intensity={3} position={[0, 4, 6]} scale={[10, 2, 1]} color="#ffffff" />
        <Lightformer form="rect" intensity={2.5} position={[-6, 0, 4]} scale={[2, 8, 1]} color="#dcd6ff" />
        <Lightformer form="rect" intensity={2} position={[6, -2, 5]} scale={[3, 6, 1]} color="#ffffff" />
        <Lightformer form="circle" intensity={1.5} position={[0, 0, 10]} scale={6} color="#f4f0ff" />
      </Environment>
      <ambientLight intensity={1.6} />
      {textures && <Cards textures={textures} count={count} parallax={parallax} still={still} />}
    </Canvas>
  );
}
