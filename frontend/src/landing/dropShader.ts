export const vertexShader = `
attribute vec2 corner;
varying vec2 spot;
void main() {
  spot = corner;
  gl_Position = vec4(corner, 0.0, 1.0);
}`;

/** A drop of water, found by stepping along each ray until it meets the surface. Small drops join it and break away. */
export const fragmentShader = `
precision highp float;
varying vec2 spot;
uniform vec2 screen;
uniform vec3 place;    // x, y and scale of the drop
uniform vec3 touch;    // x and y of the small drop that follows the pointer, and its size
uniform float time;
uniform vec3 drip;     // x, y and size of the drop that falls from above
uniform vec3 body;     // x, y and stretch of the big drop
uniform vec4 hit;      // where the last ripple began, and its strength
uniform float age;     // seconds since then
uniform float spread;  // how far the small drops have flown out
uniform float fade;
uniform sampler2D photoA;
uniform sampler2D photoB;
uniform vec2 sizeA;
uniform vec2 sizeB;

vec3 small[5];
float sizes[5];

float join(float a, float b, float k) {
  float m = max(k - abs(a - b), 0.0) / k;
  return min(a, b) - m * m * k * 0.25;
}

float water(vec3 p) {
  vec3 b = p - vec3(body.xy, 0.0);
  b = vec3(b.x, b.y / body.z, b.z) * vec3(sqrt(body.z), 1.0, sqrt(body.z)); // the amount of water stays the same
  float middle = length(b);
  float d = middle - 1.4;
  d += 0.02 * sin(b.x * 3.1 + time * 1.3) * sin(b.y * 3.4 + time * 1.1) * sin(b.z * 3.0 + time * 0.9);
  // rings run over the surface, away from the place that was hit
  float away = length(b / max(middle, 0.3) - hit.xyz);
  float front = smoothstep(0.0, 0.35, age * 2.4 - away + 0.3);
  d += 0.055 * hit.w * front * exp(-away * 0.9) * sin(away * 10.0 - age * 17.0);
  for (int i = 0; i < 5; i++) d = join(d, length(p - small[i]) - sizes[i], 0.42);
  if (drip.z > 0.01) d = join(d, length((p - vec3(drip.xy, 0.0)) * vec3(1.15, 0.8, 1.15)) - drip.z, 0.3);
  if (touch.z < 0.01) return d;
  return join(d, length(p - vec3(touch.xy, 0.25)) - touch.z, 0.5);
}

vec3 slope(vec3 p) {
  vec2 e = vec2(0.002, 0.0);
  return normalize(vec3(
    water(p + e.xyy) - water(p - e.xyy),
    water(p + e.yxy) - water(p - e.yxy),
    water(p + e.yyx) - water(p - e.yyx)));
}

vec2 inside(vec2 uv, vec2 size) {
  uv += 0.005 * sin(uv.yx * 9.0 + time * vec2(1.9, 1.3)); // the plants sway
  uv = uv * (size.x > size.y ? vec2(size.y / size.x, 1.0) : vec2(1.0, size.x / size.y)) + 0.5;
  return 1.0 - abs(mod(uv, 2.0) - 1.0); // past its edge the photo is mirrored
}

vec3 photo(vec2 uv) {
  float come = smoothstep(0.0, 1.0, clamp(fade * 2.2 - 0.6 + 0.6 * sin(uv.x * 5.0 + time) * sin(uv.y * 4.0 - time), 0.0, 1.0));
  return mix(texture2D(photoA, inside(uv, sizeA)).rgb, texture2D(photoB, inside(uv, sizeB)).rgb, fade > 0.0 ? mix(come, 1.0, smoothstep(0.8, 1.0, fade)) * smoothstep(0.0, 0.12, fade) : 0.0);
}

void main() {
  vec2 q = spot * vec2(screen.x / screen.y, 1.0);
  vec2 middle = place.xy / 2.2128;
  vec3 color = vec3(0.043, 0.035, 0.035);
  color += vec3(0.36, 0.28, 0.72) * exp(-length(q - middle) * 2.1 / max(place.z, 0.5)) * 0.5;
  color += vec3(0.43, 0.22, 0.1) * exp(-length(q - vec2(-screen.x / screen.y, -1.0)) * 1.5) * 0.4;

  vec3 eye = (vec3(0.0, 0.0, 5.2) - vec3(place.xy, 0.0)) / place.z;
  vec3 ray = normalize(vec3(q, -2.35));
  float middleAt = -dot(eye, ray);
  float off = length(eye + ray * middleAt);
  float reach = max(max(2.75, length(body.xy) + 1.9), max(length(touch.xy) + touch.z + 0.5, step(0.01, drip.z) * (length(drip.xy) + 0.5)));

  if (off < reach) {
    for (int i = 0; i < 5; i++) {
      float f = float(i);
      float turn = time * (0.42 + 0.07 * f) + f * 1.9;
      float far = 1.72 + 0.42 * sin(time * 0.55 + f * 2.1);
      small[i] = vec3(body.xy, 0.0) * (1.0 - min(spread, 1.0)) + vec3(cos(turn) * far * 1.15, sin(turn * 1.13 + f) * far * 0.82, sin(turn * 0.8 + f) * 0.55) * spread;
      sizes[i] = 0.13 + 0.05 * f;
    }
    float pixel = 2.0 / (screen.y * 2.35); // the width of one pixel, one unit away
    float at = middleAt - 2.3;
    float closest = 1000.0;
    float closestAt = at;
    for (int i = 0; i < 56; i++) {
      float d = water(eye + ray * at);
      if (d / at < closest) {
        closest = d / at;
        closestAt = at;
      }
      if (d < 0.0015 || at > middleAt + 2.3) break;
      at += d * 0.85;
    }
    float edge = 1.0 - smoothstep(0.3, 1.6, closest / pixel); // soft, so the outline has no steps
    if (edge > 0.0) {
      vec3 p = eye + ray * closestAt;
      vec3 n = slope(p);
      float rim = pow(1.0 - max(0.0, dot(n, -ray)), 3.0);
      // red, green and blue bend a little differently, as in real water
      vec2 drift = vec2(0.05 * sin(time * 0.23), 0.05 * cos(time * 0.19));
      vec2 on = p.xy - body.xy;
      vec3 seen = vec3(
        photo(drift + (on + refract(ray, n, 0.78).xy * 1.35) * 0.32).r,
        photo(drift + (on + refract(ray, n, 0.765).xy * 1.35) * 0.32).g,
        photo(drift + (on + refract(ray, n, 0.75).xy * 1.35) * 0.32).b);
      seen = pow(seen, vec3(1.12)) * 1.18;
      vec3 mirror = reflect(ray, n);
      float window = smoothstep(0.55, 0.9, mirror.y) * smoothstep(0.95, 0.3, abs(mirror.x + 0.15));
      float side = smoothstep(0.72, 0.95, -mirror.x) * 0.5;
      float shine = pow(max(0.0, dot(mirror, normalize(vec3(-0.45, 0.8, 0.55)))), 90.0);
      vec3 drop = seen * (1.0 - rim * 0.75) * (0.72 + 0.28 * max(0.0, n.z));
      drop += vec3(0.68, 0.6, 1.0) * rim * 0.9 + window * 0.24 + shine * 1.1 + vec3(0.72, 0.66, 1.0) * side;
      drop += (0.5 + 0.5 * cos(6.283 * (vec3(0.0, 0.33, 0.67) + rim * 1.6 + n.y * 0.4 + time * 0.05))) * rim * 0.28;
      color = mix(color, drop, edge);
    }
  }
  color += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 160.0; // no bands in the dark
  gl_FragColor = vec4(color, 1.0);
}`;
