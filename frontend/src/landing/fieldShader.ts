export const vertexShader = `
attribute vec2 corner;
varying vec2 place;
void main() {
  place = vec2(corner.x * 0.5 + 0.5, 0.5 - corner.y * 0.5);
  gl_Position = vec4(corner, 0.0, 1.0);
}`;

/** Makes two still photos move like film, and fades from one to the other. y goes down, 0 to 1. */
export const fragmentShader = `
precision highp float;
varying vec2 place;
uniform vec2 screen;
uniform vec2 pointer;
uniform float time;
uniform float fade;

uniform sampler2D photoA, photoB, motionA, motionB;
uniform vec2 sizeA, sizeB;
uniform vec4 lookA, lookB; // where the sun is (xy) and where the camera moves to (zw)
uniform vec2 stateA, stateB; // age in seconds, and how much rain

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
float cloudy(vec2 p) {
  return noise(p) * 0.55 + noise(p * 2.1 + 7.0) * 0.3 + noise(p * 4.3 + 3.0) * 0.15;
}

// One sheet of falling rain. Near sheets are bigger and faster.
float drops(vec2 p, float scale, float speed) {
  p.x += p.y * 0.09;
  p *= vec2(scale * 3.2, scale * 0.28);
  float column = floor(p.x);
  p.y -= time * speed * (0.85 + 0.3 * hash(vec2(column, 1.0))) + hash(vec2(column, 9.0)) * 20.0;
  vec2 cell = vec2(column, floor(p.y));
  vec2 f = fract(p);
  float here = step(0.62, hash(cell));
  float thin = 1.0 - smoothstep(0.0, 0.09, abs(f.x - 0.2 - 0.6 * hash(cell + 3.0)));
  float tail = smoothstep(0.25, 0.75, f.y) * (1.0 - smoothstep(0.9, 1.0, f.y));
  return here * thin * tail;
}

vec3 film(sampler2D photo, sampler2D motion, vec2 size, vec4 look, vec2 state) {
  // Fill the screen with the photo, like object-fit: cover
  float ratio = (screen.x / screen.y) / (size.x / size.y);
  vec2 cover = ratio > 1.0 ? vec2(1.0, 1.0 / ratio) : vec2(ratio, 1.0);
  float zoom = 1.06 + state.x * 0.007;
  vec2 halfSize = cover / zoom * 0.5;
  vec2 middle = clamp(look.zw, halfSize, 1.0 - halfSize);
  vec2 uv = middle + (place - 0.5) * cover / zoom;

  // What is low in the photo is near, so it moves more when the pointer moves
  float near = smoothstep(0.35, 1.0, uv.y);
  uv -= pointer * vec2(0.012, 0.006) * (0.25 + near);

  vec3 what = texture2D(motion, uv).rgb;
  float wide = size.x / size.y;
  vec2 world = vec2(uv.x * wide, uv.y);

  // Gusts cross the field from the left. Leaves lean with the gust and tremble a little.
  float gust = cloudy(vec2(world.x * 2.2 - time * 0.55, world.y * 3.0 + time * 0.05));
  float lean = (gust - 0.35) * 0.016 + sin(time * 1.3 + world.x * 5.0) * 0.0025;
  float tremble = sin(time * 5.2 + world.x * 46.0 + world.y * 31.0) * 0.0011 + sin(time * 3.7 - world.x * 27.0 + world.y * 52.0) * 0.001;
  vec2 move = vec2(lean + tremble, (lean * 0.25 + tremble * 0.7)) * what.r;

  // Water
  float wave = sin(world.y * 190.0 - time * 1.9 + noise(world * 12.0) * 6.0) + sin(world.y * 97.0 + time * 1.2 + world.x * 14.0);
  move += vec2(wave * 0.0016, wave * 0.0006) * what.g;
  uv += move;

  // Clouds: two copies drift and take turns, so the drift never ends
  vec3 color = texture2D(photo, uv).rgb;
  if (what.b > 0.01) {
    float turnA = fract(time * 0.055), turnB = fract(time * 0.055 + 0.5);
    vec2 drift = vec2(-0.085, 0.006) * what.b;
    vec3 skyA = texture2D(photo, uv + drift * (turnA - 0.5)).rgb;
    vec3 skyB = texture2D(photo, uv + drift * (turnB - 0.5)).rgb;
    color = mix(color, mix(skyA, skyB, abs(turnA * 2.0 - 1.0)), what.b);
  }

  // Light runs over the crops with the wind, and glints on the water
  color *= 1.0 + (gust - 0.5) * 0.5 * what.r * smoothstep(0.35, 0.7, uv.y);
  color += vec3(1.0, 0.86, 0.6) * pow(max(0.0, noise(vec2(world.x * 60.0, world.y * 170.0 - time * 1.4)) - 0.72) * 3.4, 2.0) * what.g * 0.5;
  // Shadows of clouds on the land
  color *= 1.0 - 0.26 * smoothstep(0.45, 0.75, cloudy(world * 1.1 + vec2(-time * 0.045, 4.0))) * (1.0 - what.b);

  // Sunlight through the air
  vec2 ray = (uv - look.xy) * vec2(wide, 1.0);
  vec2 way = normalize(ray + 0.0001); // a direction, not an angle: an angle has a seam where it starts again
  float beams = noise(way * 4.5 + time * 0.06) * noise(way * 11.0 - time * 0.05 + 30.0);
  float dry = 1.0 - state.y;
  color += vec3(1.0, 0.78, 0.48) * (beams * 0.55 * smoothstep(1.3, 0.05, length(ray)) + 0.16 * exp(-length(ray) * 3.2)) * dry;

  if (state.y > 0.0) {
    color = mix(color, vec3(dot(color, vec3(0.3, 0.5, 0.2))) * vec3(0.9, 0.98, 1.08), 0.35) * 0.82;
    float mist = cloudy(vec2(world.x * 1.7 - time * 0.07, world.y * 3.4)) * smoothstep(0.12, 0.4, uv.y) * smoothstep(0.85, 0.4, uv.y);
    color = mix(color, vec3(0.72, 0.79, 0.84), mist * 0.5);
    vec2 glass = place * vec2(screen.x / screen.y, 1.0);
    color += vec3(0.75, 0.83, 0.95) * (drops(glass, 9.0, 2.6) * 0.32 + drops(glass + 3.1, 17.0, 3.6) * 0.2 + drops(glass + 8.7, 30.0, 4.6) * 0.13);
  }
  return color;
}

void main() {
  vec3 color = film(photoA, motionA, sizeA, lookA, stateA);
  if (fade > 0.0) {
    // The next photo comes in like light through clouds, not as a flat mix
    vec3 next = film(photoB, motionB, sizeB, lookB, stateB);
    float edge = cloudy(place * vec2(screen.x / screen.y, 1.0) * 1.6 + 2.0);
    color = mix(color, next, smoothstep(0.0, 1.0, clamp(fade * 1.9 - edge * 0.9, 0.0, 1.0)));
  }
  color += (hash(place * 700.0 + fract(time)) - 0.5) * 0.025; // film grain
  gl_FragColor = vec4(color, 1.0);
}`;
