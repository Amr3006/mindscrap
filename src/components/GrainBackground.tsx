// Grainy gradient page background. WebGL2 shader adapted from the React Bits "Grainient" component, tuned to the Mindscrap
// palette. It animates for a few seconds after load and then settles into a still frame, so it costs nothing while you scroll.
// Modes (View settings): on = animate then settle, still = static, off = plain colour. Falls back to the plain colour if WebGL2 is missing.
import { useEffect, useRef } from 'react';

const VERT = `#version 300 es
out vec2 vUv;
void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  vUv = p;
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

const FIELD = `#version 300 es
precision highp float;
precision highp int;
uniform float uAspect;
uniform float uTime;
uniform vec3 uRamp[8];
uniform int uCount;
uniform vec2 uDir;
uniform float uExtent;
uniform float uSoftness;
uniform float uFlow;
uniform float uScale;
uniform float uSilk;
uniform float uSettle;
uniform float uReveal;
uniform float uShift;
in vec2 vUv;
out vec4 outColor;

vec2 hash2(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.103, 0.0973));
  q += dot(q, q.yzx + 33.33);
  return fract((q.xx + q.yz) * q.zy) * 2.0 - 1.0;
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  float a = dot(hash2(i), f);
  float b = dot(hash2(i + vec2(1.0, 0.0)), f - vec2(1.0, 0.0));
  float c = dot(hash2(i + vec2(0.0, 1.0)), f - vec2(0.0, 1.0));
  float d = dot(hash2(i + vec2(1.0, 1.0)), f - vec2(1.0, 1.0));
  return 0.5 + 0.5 * mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

vec2 drift(vec2 p, float t) {
  vec2 w1 = vec2(
    noise(p * 0.85 + vec2(t * 0.11, t * 0.07)),
    noise(p * 0.85 + vec2(4.1, 1.7) - vec2(t * 0.08, t * 0.12))
  );
  vec2 w2 = vec2(
    noise(p * 1.55 + w1 * 1.8 + vec2(1.3, 7.1) + t * 0.05),
    noise(p * 1.55 + w1 * 1.8 + vec2(6.4, 2.2) - t * 0.06)
  );
  return (w1 - 0.5) * 1.1 + (w2 - 0.5) * 0.55;
}

vec2 warp(vec2 p) {
  vec2 q = p / uScale;
  q += vec2(-uDir.y, uDir.x) * uTime * 0.45;
  return p + drift(q, uTime) * uFlow * uScale * uSettle;
}

float coord(vec2 p) {
  vec2 w = warp(p);
  return dot(w, uDir) / uExtent + 0.5;
}

vec3 labToRgb(vec3 lab) {
  float l = lab.x + 0.3963377774 * lab.y + 0.2158037573 * lab.z;
  float m = lab.x - 0.1055613458 * lab.y - 0.0638541728 * lab.z;
  float s = lab.x - 0.0894841775 * lab.y - 1.2914855480 * lab.z;
  l = l * l * l;
  m = m * m * m;
  s = s * s * s;
  return vec3(
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s
  );
}

vec3 encode(vec3 c) {
  c = clamp(c, 0.0, 1.0);
  return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
}

void main() {
  vec2 p = (vUv - 0.5) * vec2(uAspect, 1.0);
  p.y += uShift;
  float raw = coord(p);
  float s = clamp(raw, 0.0, 1.0);
  float scaled = s * float(uCount - 1);
  int index = int(min(floor(scaled), float(uCount - 2)));
  float f = scaled - float(index);
  float edge = max(uSoftness * 0.5, fwidth(scaled) * 0.75);
  float shaped = smoothstep(0.5 - edge, 0.5 + edge, f);
  vec3 from = uRamp[0];
  vec3 to = uRamp[1];
  for (int i = 0; i < 7; i++) {
    if (i == index) {
      from = uRamp[i];
      to = uRamp[i + 1];
    }
  }
  vec3 lab = mix(from, to, shaped);
  if (uSilk > 0.0) {
    vec2 grad = vec2(coord(p + vec2(0.004, 0.0)) - raw, coord(p + vec2(0.0, 0.004)) - raw) / 0.004;
    vec2 slope = grad * sin(3.14159265 * clamp(raw, 0.0, 1.0)) * uSilk * 4.0;
    vec3 normal = normalize(vec3(-slope, 1.0));
    vec3 light = normalize(vec3(-uDir.y, uDir.x, 1.2));
    float diffuse = dot(normal, light) - light.z;
    lab = uRamp[0] + (lab - uRamp[0]) * (1.0 + (diffuse * 0.35 + max(diffuse, 0.0) * diffuse * 0.6) * uSilk);
  }
  lab = mix(uRamp[0], lab, smoothstep(0.0, 1.0, uReveal * 1.5 - length(vUv - 0.5) * 0.6));
  outColor = vec4(encode(labToRgb(lab)), 1.0);
}`;

const COMPOSITE = `#version 300 es
precision highp float;
uniform sampler2D uField;
uniform float uGrain;
uniform float uGrainSize;
in vec2 vUv;
out vec4 outColor;

float hash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}

float clump(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}

void main() {
  vec3 color = texture(uField, vUv).rgb;
  vec2 pixel = gl_FragCoord.xy;
  float fine = hash(pixel) + hash(pixel + 7.13) - 1.0;
  float coarse = (clump(pixel / max(uGrainSize, 1.0)) - 0.5) * 2.0;
  float grain = mix(fine, coarse, clamp(uGrainSize - 1.0, 0.0, 1.0) * 0.8);
  float luma = dot(color, vec3(0.2126, 0.7152, 0.0722));
  color += grain * uGrain * (0.45 + 2.2 * luma * (1.0 - luma));
  outColor = vec4(clamp(color, 0.0, 1.0), 1.0);
}`;

// Palette: first colour = the hero's peach (top of the page), fading into the app background colour.
const LIGHT = ['#f3d6c0', '#f8e6d8', '#f7f3ec', '#f4e2d3', '#f7f3ec'];
const DARK = ['#3a2a20', '#2a2019', '#1d1916', '#2c211a', '#1d1916'];

const hex = (h: string) => {
  const n = parseInt(h.slice(1), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
};
const lin = (v: number) => (v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4));
const toLab = ([r, g, b]: number[]) => {
  const lr = lin(r), lg = lin(g), lb = lin(b);
  const l = Math.cbrt(0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb);
  const m = Math.cbrt(0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb);
  const s = Math.cbrt(0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
};

type Prog = { program: WebGLProgram; u: Record<string, WebGLUniformLocation | null> };
function shader(gl: WebGL2RenderingContext, type: number, src: string) {
  const s = gl.createShader(type);
  if (!s) return null;
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (gl.getShaderParameter(s, gl.COMPILE_STATUS)) return s;
  gl.deleteShader(s);
  return null;
}
function link(gl: WebGL2RenderingContext, frag: string): Prog | null {
  const v = shader(gl, gl.VERTEX_SHADER, VERT);
  const f = shader(gl, gl.FRAGMENT_SHADER, frag);
  const program = gl.createProgram();
  if (!v || !f || !program) return null;
  gl.attachShader(program, v);
  gl.attachShader(program, f);
  gl.linkProgram(program);
  gl.deleteShader(v);
  gl.deleteShader(f);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    return null;
  }
  const u: Prog['u'] = {};
  const n = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < n; i++) {
    const info = gl.getActiveUniform(program, i);
    if (!info) continue;
    const name = info.name.replace(/\[0\]$/, '');
    u[name] = gl.getUniformLocation(program, name);
  }
  return { program, u };
}

export function GrainBackground() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'low-power' }) as WebGL2RenderingContext | null;
    const field = gl && link(gl, FIELD);
    const comp = gl && link(gl, COMPOSITE);
    if (!gl || !field || !comp) {
      canvas.style.display = 'none'; // plain background colour stays
      return;
    }
    const vao = gl.createVertexArray();
    const tex = gl.createTexture();
    const fbo = gl.createFramebuffer();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const fs = { w: 0, h: 0 };
    const st = { time: 7.3, elapsed: 0, raf: 0, last: 0, intro: 1, prevY: 0, vel: 0, shift: 0 };
    const DUR = 6; // seconds of motion, slowing to a stop
    const root = document.documentElement;
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const mq = matchMedia('(prefers-color-scheme: dark)');
    const dark = () => {
      const t = root.dataset.theme;
      return t === 'dark' || (t !== 'light' && mq.matches);
    };
    const mode = () => root.getAttribute('data-v-grain') || 'on';
    const ramp = new Float32Array(24);
    let rampKey = '';
    const syncRamp = (d: boolean) => {
      const pal = d ? DARK : LIGHT;
      if (rampKey === pal.join()) return;
      rampKey = pal.join();
      const labs = pal.map((c) => toLab(hex(c)));
      for (let i = 0; i < 8; i++) ramp.set(labs[Math.min(i, labs.length - 1)], i * 3);
    };

    const draw = () => {
      const d = dark();
      syncRamp(d);
      const aspect = canvas.width / canvas.height;
      gl.bindVertexArray(vao);
      gl.disable(gl.BLEND);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      gl.viewport(0, 0, fs.w, fs.h);
      gl.useProgram(field.program);
      const fu = field.u;
      gl.uniform1f(fu.uAspect, aspect);
      gl.uniform1f(fu.uTime, st.time);
      gl.uniform3fv(fu.uRamp, ramp);
      gl.uniform1i(fu.uCount, 5);
      gl.uniform2f(fu.uDir, 0, -1); // top -> bottom
      gl.uniform1f(fu.uExtent, 1);
      gl.uniform1f(fu.uSoftness, 1);
      gl.uniform1f(fu.uFlow, 0.9 + st.vel);
      gl.uniform1f(fu.uShift, Math.sin(st.shift) * 0.3);
      gl.uniform1f(fu.uScale, 1.2);
      gl.uniform1f(fu.uSilk, 0.3);
      const e = st.intro * st.intro * (3 - 2 * st.intro);
      gl.uniform1f(fu.uSettle, e);
      gl.uniform1f(fu.uReveal, st.intro);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.useProgram(comp.program);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.uniform1i(comp.u.uField, 0);
      gl.uniform1f(comp.u.uGrain, d ? 0.05 : 0.06);
      gl.uniform1f(comp.u.uGrainSize, 1.4 * Math.min(window.devicePixelRatio || 1, 1.5));
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };

    const resize = () => {
      const ratio = Math.min(window.devicePixelRatio || 1, 1.5);
      const w = Math.max(1, Math.round(window.innerWidth * ratio));
      const h = Math.max(1, Math.round(window.innerHeight * ratio));
      if (canvas.width === w && canvas.height === h && fs.w) return;
      canvas.width = w;
      canvas.height = h;
      fs.w = Math.max(1, Math.round(w / 2));
      fs.h = Math.max(1, Math.round(h / 2));
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, fs.w, fs.h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      if (mode() !== 'off') draw();
    };

    const loop = (now: number) => {
      st.raf = 0;
      if (document.hidden || (mode() !== 'on' && mode() !== 'live')) return;
      const dt = st.last ? Math.min(0.05, (now - st.last) / 1000) : 1 / 60;
      st.last = now;
      st.elapsed += dt;
      const live = mode() === 'live';
      const k = live ? 0 : Math.min(1, st.elapsed / DUR);
      // Live only: faster drift, and scrolling pushes the gradient (shift), swirls it (flow) and speeds it up
      const dy = live ? window.scrollY - st.prevY : 0;
      st.prevY = window.scrollY;
      st.vel += ((live ? Math.min(1.2, Math.abs(dy) * 0.02) : 0) - st.vel) * 0.1;
      st.shift += dy * 0.0006;
      st.time += dt * 0.16 * (live ? 2.6 : 1) * (1 - k * k * (3 - 2 * k)) + Math.abs(dy) * 0.0008;
      st.intro = Math.min(1, st.elapsed / 1.6);
      draw();
      canvas.classList.add('ready');
      if (live || st.elapsed < DUR) st.raf = requestAnimationFrame(loop);
    };
    const start = () => {
      cancelAnimationFrame(st.raf);
      st.vel = 0;
      st.shift = 0;
      st.prevY = window.scrollY;
      st.raf = 0;
      const m = mode();
      if (m === 'off') {
        canvas.classList.remove('ready');
        return;
      }
      if (m === 'still' || reduce) {
        st.time = 7.3;
        st.intro = 1;
        draw();
        canvas.classList.add('ready');
        return;
      }
      st.elapsed = 0;
      st.time = 0;
      st.last = 0;
      st.intro = 0;
      st.raf = requestAnimationFrame(loop);
    };

    let prev = mode();
    const mo = new MutationObserver(() => {
      if (mode() !== prev) {
        prev = mode();
        start();
      } else if (prev !== 'off') draw();
    });
    mo.observe(root, { attributes: true, attributeFilter: ['data-theme', 'data-v-grain'] });
    const onScheme = () => prev !== 'off' && draw();
    mq.addEventListener('change', onScheme);
    let rt = 0;
    const onResize = () => {
      clearTimeout(rt);
      rt = window.setTimeout(resize, 120);
    };
    window.addEventListener('resize', onResize);
    const onVis = () => {
      if (!document.hidden && (mode() === 'live' || (mode() === 'on' && st.elapsed < DUR)) && !st.raf && st.elapsed > 0) {
        st.last = 0;
        st.raf = requestAnimationFrame(loop);
      }
    };
    document.addEventListener('visibilitychange', onVis);
    resize();
    start();
    return () => {
      cancelAnimationFrame(st.raf);
      clearTimeout(rt);
      mo.disconnect();
      mq.removeEventListener('change', onScheme);
      window.removeEventListener('resize', onResize);
      document.removeEventListener('visibilitychange', onVis);
      gl.deleteTexture(tex);
      gl.deleteFramebuffer(fbo);
      gl.deleteVertexArray(vao);
      gl.deleteProgram(field.program);
      gl.deleteProgram(comp.program);
    };
  }, []);
  return <canvas ref={ref} className="grain-bg" aria-hidden="true" />;
}
