import { useEffect, useRef, useState } from "react";
import { makeMotion, move, touchWater } from "./dropMotion";
import { HALF, PHOTOS, photoAt, placeDrop } from "./dropScene";
import { fragmentShader, vertexShader } from "./dropShader";

const src = (photo: string) => `/home/${photo}.webp`;

// This runs when the sign-in page is fetched early, so its first photo is there before the page opens
if (typeof Image !== "undefined") new Image().src = src(PHOTOS[0]);

function loadImage(url: string) {
  const img = new Image();
  img.src = url;
  return img.decode().then(() => img);
}

function start(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext("webgl", { antialias: false, alpha: false });
  if (!gl) return null;
  const program = gl.createProgram()!;
  for (const [type, text] of [[gl.VERTEX_SHADER, vertexShader], [gl.FRAGMENT_SHADER, fragmentShader]] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, text);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.bindAttribLocation(program, 0, "corner");
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    console.error(gl.getProgramInfoLog(program));
    return null;
  }
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const at = (name: string) => gl.getUniformLocation(program, name);
  gl.uniform1i(at("photoA"), 0);
  gl.uniform1i(at("photoB"), 1);
  return { gl, at };
}

function makeTexture(gl: WebGLRenderingContext, img: HTMLImageElement) {
  const texture = gl.createTexture()!;
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img);
  for (const [key, value] of [
    [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
    [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
    [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
    [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
  ])
    gl.texParameteri(gl.TEXTURE_2D, key, value);
  return texture;
}

/**
 * A drop of water with the crops inside it. A small drop follows the pointer and joins the big one.
 * With reduced motion it stands still, and without WebGL a round photo stands in its place.
 */
export default function WaterDrop() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const el = canvas.current!;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const made = start(el);
    if (!made) return setFailed(true);
    const { gl, at } = made;
    const where = Object.fromEntries(
      ["screen", "place", "touch", "time", "drip", "body", "hit", "age", "spread", "fade", "sizeA", "sizeB"].map((n) => [n, at(n)])
    );
    const photos: ({ texture: WebGLTexture; size: [number, number] } | undefined)[] = [];
    let gone = false;
    let frame = 0;
    let begin = 0;
    let quality = 1;
    let slow = 0;
    let last = 0;
    const water = makeMotion();
    if (calm) Object.assign(water, { y: 0, spread: 1, landed: true });
    let place = { x: 0, y: 0, scale: 1 };
    const aim = { x: 0, y: 0, size: 0 };
    const small = { x: 0, y: 0, size: 0 };

    const load = async (i: number) => {
      const picture = await loadImage(src(PHOTOS[i]));
      if (!gone) photos[i] = { texture: makeTexture(gl, picture), size: [picture.width, picture.height] };
    };

    const paint = (seconds: number) => {
      let { now, next, fade } = photoAt(seconds);
      if (!photos[now] || !photos[next]) [now, next, fade] = [0, 0, 0]; // stay on the first until the others are here
      [now, next].forEach((i, unit) => {
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.bindTexture(gl.TEXTURE_2D, photos[i]!.texture);
        gl.uniform2f(where[unit ? "sizeB" : "sizeA"], ...photos[i]!.size);
      });
      gl.uniform2f(where.screen, el.width, el.height);
      gl.uniform3f(where.place, place.x, place.y, place.scale);
      gl.uniform3f(where.touch, small.x, small.y, small.size);
      gl.uniform1f(where.time, seconds);
      gl.uniform3f(where.drip, water.drip.x, water.drip.y, water.drip.size);
      gl.uniform3f(where.body, water.x, water.y, water.stretch);
      gl.uniform4f(where.hit, ...water.hit, water.ripple);
      gl.uniform1f(where.age, water.age);
      gl.uniform1f(where.spread, water.spread);
      gl.uniform1f(where.fade, fade);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };

    const draw = (now: number) => {
      begin ||= now;
      const step = Math.min(0.1, (now - last) / 1000);
      // Slow frames again and again: draw fewer pixels
      slow = now - last > 26 && now - last < 500 ? slow + 1 : Math.max(0, slow - 1);
      last = now;
      if (slow > 30 && quality > 0.45) {
        quality *= 0.75;
        slow = 0;
        fit();
      }
      const ease = 1 - Math.exp(-step * 5);
      small.x += (aim.x - small.x) * ease;
      small.y += (aim.y - small.y) * ease;
      small.size += (aim.size - small.size) * ease;
      const pull = aim.size ? 0.16 / (1 + Math.hypot(small.x, small.y) * 0.5) : 0;
      move(water, step, { x: small.x * pull, y: small.y * pull });
      paint((now - begin) / 1000);
      frame = requestAnimationFrame(draw);
    };

    const fit = () => {
      const sharp = Math.min(1.5, window.devicePixelRatio) * quality;
      el.width = Math.round(el.clientWidth * sharp);
      el.height = Math.round(el.clientHeight * sharp);
      place = placeDrop(el.clientWidth, el.clientHeight);
      gl.viewport(0, 0, el.width, el.height);
      if (calm && photos[0]) paint(2);
    };
    const resize = new ResizeObserver(fit);
    resize.observe(el);

    const follow = (e: PointerEvent) => {
      const unit = (2 * HALF) / el.clientHeight;
      aim.x = ((e.clientX - el.clientWidth / 2) * unit - place.x) / place.scale;
      aim.y = ((el.clientHeight / 2 - e.clientY) * unit - place.y) / place.scale;
      if (!aim.size) [small.x, small.y] = [aim.x, aim.y];
      aim.size = 0.3;
    };
    const press = (e: PointerEvent) => {
      follow(e);
      touchWater(water, aim.x - water.x, aim.y - water.y, 1);
    };
    const lift = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") aim.size = 0; // no finger, no small drop
    };
    const type = () => touchWater(water, -1.4, 0, 0.4); // from the side of the card
    const lost = () => {
      cancelAnimationFrame(frame);
      setFailed(true);
    };
    el.addEventListener("webglcontextlost", lost);
    if (!calm) {
      window.addEventListener("pointermove", follow, { passive: true });
      window.addEventListener("pointerdown", press, { passive: true });
      window.addEventListener("pointerup", lift);
      window.addEventListener("pointercancel", lift);
      window.addEventListener("input", type);
    }

    (async () => {
      await load(0);
      if (gone) return;
      if (calm) return fit();
      frame = requestAnimationFrame(draw);
      for (let i = 1; i < PHOTOS.length; i++) await load(i);
    })().catch(() => {}); // a photo that does not come is simply not shown

    return () => {
      gone = true;
      cancelAnimationFrame(frame);
      resize.disconnect();
      window.removeEventListener("pointermove", follow);
      window.removeEventListener("pointerdown", press);
      window.removeEventListener("pointerup", lift);
      window.removeEventListener("pointercancel", lift);
      window.removeEventListener("input", type);
      el.removeEventListener("webglcontextlost", lost);
      photos.forEach((photo) => photo && gl.deleteTexture(photo.texture));
    };
  }, []);

  return (
    <div className="water-drop" aria-hidden="true">
      {failed ? <img src={src(PHOTOS[0])} alt="" /> : <canvas ref={canvas} />}
    </div>
  );
}
