import { useEffect, useRef } from "react";
import { fragmentShader, vertexShader } from "./fieldShader";
import { SCENES, sceneAt } from "./fieldScenes";

const src = (photo: string) => `/home/${photo}.webp`;

// This runs when the sign-in page is fetched early, so its first photo is there before the page opens
if (typeof Image !== "undefined") new Image().src = src(SCENES[0].photo);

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
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    console.error(gl.getProgramInfoLog(program));
    return null;
  }
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.bindAttribLocation(program, 0, "corner");
  gl.vertexAttribPointer(gl.getAttribLocation(program, "corner"), 2, gl.FLOAT, false, 0, 0);
  const at = (name: string) => gl.getUniformLocation(program, name);
  ["photoA", "motionA", "photoB", "motionB"].forEach((name, i) => gl.uniform1i(at(name), i));
  return { gl, at };
}

function makeTexture(gl: WebGLRenderingContext, img: HTMLImageElement) {
  const texture = gl.createTexture()!;
  gl.bindTexture(gl.TEXTURE_2D, texture);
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

/** Real farm photos that move like film behind the sign-in card. Without WebGL or motion, the first photo stands still. */
export default function FieldScene() {
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const el = canvas.current!;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const made = start(el);
    if (!made) return;
    const { gl, at } = made;
    const names = ["photoA", "motionA", "photoB", "motionB"];
    const where = Object.fromEntries(
      ["screen", "pointer", "time", "fade", "sizeA", "sizeB", "lookA", "lookB", "stateA", "stateB", ...names].map((n) => [n, at(n)])
    );
    type Film = { photo: WebGLTexture; motion: WebGLTexture; size: [number, number] };
    const films: (Film | undefined)[] = [];
    let gone = false;
    let frame = 0;
    let begin = 0;
    let quality = 1;
    let slow = 0;
    let last = 0;
    const aim = { x: 0, y: 0 };
    const eye = { x: 0, y: 0 };

    const load = async (i: number) => {
      const { photo } = SCENES[i];
      const [picture, motion] = await Promise.all([loadImage(src(photo)), loadImage(src(`${photo}-motion`))]);
      if (gone) return;
      films[i] = { photo: makeTexture(gl, picture), motion: makeTexture(gl, motion), size: [picture.width, picture.height] };
    };

    const use = (side: "A" | "B", i: number, age: number) => {
      const film = films[i]!;
      const { sun, zoomAt, rain } = SCENES[i];
      const unit = side === "A" ? 0 : 2;
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, film.photo);
      gl.activeTexture(gl.TEXTURE1 + unit);
      gl.bindTexture(gl.TEXTURE_2D, film.motion);
      gl.uniform2f(where[`size${side}`], ...film.size);
      gl.uniform4f(where[`look${side}`], sun[0], sun[1], zoomAt[0], zoomAt[1]);
      gl.uniform2f(where[`state${side}`], age, rain);
    };

    const draw = (now: number) => {
      begin ||= now;
      // Slow frames again and again: draw fewer pixels
      slow = now - last > 26 && now - last < 500 ? slow + 1 : Math.max(0, slow - 1);
      last = now;
      if (slow > 30 && quality > 0.45) {
        quality *= 0.75;
        slow = 0;
        fit();
      }
      const seconds = (now - begin) / 1000;
      let { now: first, next, age, fade } = sceneAt(seconds);
      if (!films[first] || !films[next]) [first, next, age, fade] = [0, 0, seconds, 0]; // stay on the first until the others are here
      eye.x += (aim.x - eye.x) * 0.045;
      eye.y += (aim.y - eye.y) * 0.045;
      use("A", first, age);
      use("B", next, fade * 1.8);
      gl.uniform2f(where.screen, el.width, el.height);
      gl.uniform2f(where.pointer, eye.x, eye.y);
      gl.uniform1f(where.time, seconds);
      gl.uniform1f(where.fade, fade);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      el.style.opacity = "1";
      frame = requestAnimationFrame(draw);
    };

    const fit = () => {
      const sharp = Math.min(1.5, window.devicePixelRatio) * quality;
      el.width = Math.round(el.clientWidth * sharp);
      el.height = Math.round(el.clientHeight * sharp);
      gl.viewport(0, 0, el.width, el.height);
    };
    const resize = new ResizeObserver(fit);
    resize.observe(el);
    const follow = (e: PointerEvent) => {
      aim.x = (e.clientX / window.innerWidth) * 2 - 1;
      aim.y = (e.clientY / window.innerHeight) * 2 - 1;
    };
    window.addEventListener("pointermove", follow, { passive: true });
    const lost = () => {
      cancelAnimationFrame(frame);
      el.style.opacity = "0"; // the still photo is under it
    };
    el.addEventListener("webglcontextlost", lost);

    (async () => {
      await load(0);
      if (gone) return;
      frame = requestAnimationFrame(draw);
      for (let i = 1; i < SCENES.length; i++) await load(i);
    })().catch(() => {}); // a photo that does not come is simply not shown

    return () => {
      gone = true;
      cancelAnimationFrame(frame);
      resize.disconnect();
      window.removeEventListener("pointermove", follow);
      el.removeEventListener("webglcontextlost", lost);
      films.forEach((film) => film && [film.photo, film.motion].forEach((t) => gl.deleteTexture(t)));
    };
  }, []);

  return (
    <div className="field-scene" aria-hidden="true">
      <img src={src(SCENES[0].photo)} alt="" />
      <canvas ref={canvas} style={{ opacity: 0 }} />
    </div>
  );
}
