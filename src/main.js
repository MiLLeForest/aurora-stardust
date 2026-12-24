import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import "./style.css";

/* ------------------------------------------------------------------ *
 *  Aurora Stardust · 极夜星尘
 *  Original MIT-licensed interactive 3D particle Christmas tree.
 *  Palette: glacier cyan + snow white + champagne gold accents.
 * ------------------------------------------------------------------ */

const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const sstep = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

/** Deterministic PRNG so every visitor sees the exact same tree. */
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const params = new URLSearchParams(location.search);
const PURE = params.get("pure") === "1" || params.get("ui") === "0";
const NO_AUTO = params.get("noauto") === "1";
const NO_VEIL = params.get("noveil") === "1";

/* ----------------------------- palette ---------------------------- */
const C = {
  snow: [0.86, 0.95, 1.0],
  ice: [0.48, 0.78, 1.0],
  glacier: [0.20, 0.56, 0.95],
  deep: [0.16, 0.44, 0.82],
  mint: [0.40, 0.90, 0.82],
  violet: [0.56, 0.58, 1.0],
  gold: [1.0, 0.76, 0.42],
  warm: [1.0, 0.86, 0.64],
  rose: [1.0, 0.55, 0.48],
  trunk: [0.85, 0.55, 0.32],
  spruce: [0.06, 0.36, 0.38],
  pine: [0.10, 0.52, 0.52],
  jade: [0.28, 0.82, 0.72],
};

/* --------------------------- scene basics ------------------------- */
const canvas = document.getElementById("scene");
let renderer;
try {
  renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
    powerPreference: "high-performance",
  });
} catch (err) {
  document.getElementById("webgl-error").hidden = false;
  document.getElementById("veil")?.classList.add("is-done");
  throw err;
}

const DPR_CAP = 1.75;
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, DPR_CAP));
renderer.setSize(window.innerWidth, window.innerHeight, false);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
renderer.setClearColor(0x02050c, 1);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(34, window.innerWidth / window.innerHeight, 0.1, 220);

const composer = new EffectComposer(renderer);
composer.setPixelRatio(renderer.getPixelRatio());
composer.setSize(window.innerWidth, window.innerHeight);
composer.addPass(new RenderPass(scene, camera));
const bloomPass = new UnrealBloomPass(
  new THREE.Vector2(window.innerWidth, window.innerHeight),
  0.52,
  0.62,
  0.46
);
composer.addPass(bloomPass);
composer.addPass(new OutputPass());

/* ------------------------- night sky dome ------------------------- */
function buildSky() {
  const geo = new THREE.SphereGeometry(95, 32, 24);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {},
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        float h = normalize(vDir).y;
        vec3 low  = vec3(0.003, 0.007, 0.016);
        vec3 mid  = vec3(0.012, 0.036, 0.062);
        vec3 high = vec3(0.004, 0.011, 0.030);
        vec3 col = mix(low, mid, smoothstep(-0.55, 0.06, h));
        col = mix(col, high, smoothstep(0.08, 0.72, h));
        float glow = exp(-pow((h - 0.02) * 6.5, 2.0)) * 0.03;
        col += vec3(0.10, 0.38, 0.52) * glow;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.renderOrder = -20;
  mesh.frustumCulled = false;
  scene.add(mesh);
}
buildSky();

/* ---------------------------- starfield --------------------------- */
function buildStars() {
  const rnd = mulberry32(4109);
  const N = 1700;
  const pos = new Float32Array(N * 3);
  const col = new Float32Array(N * 3);
  const size = new Float32Array(N);
  const phase = new Float32Array(N);

  for (let i = 0; i < N; i++) {
    const u = rnd() * 2 - 1;
    const theta = rnd() * TAU;
    const r = 54 + rnd() * 34;
    const sinT = Math.sqrt(1 - u * u);
    pos[i * 3] = r * sinT * Math.cos(theta);
    pos[i * 3 + 1] = r * u * 0.72 + 6;
    pos[i * 3 + 2] = -Math.abs(r * sinT * Math.sin(theta)) * 0.82 - 10;

    const pick = rnd();
    const c = pick < 0.58 ? C.snow : pick < 0.82 ? C.ice : pick < 0.93 ? C.mint : pick < 0.985 ? C.gold : C.rose;
    const b = 0.35 + Math.pow(rnd(), 2.2) * 1.5;
    col[i * 3] = c[0] * b;
    col[i * 3 + 1] = c[1] * b;
    col[i * 3 + 2] = c[2] * b;
    size[i] = 0.75 + Math.pow(rnd(), 2.4) * 2.1;
    phase[i] = rnd();
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.setAttribute("aColor", new THREE.BufferAttribute(col, 3));
  geo.setAttribute("aSize", new THREE.BufferAttribute(size, 1));
  geo.setAttribute("aPhase", new THREE.BufferAttribute(phase, 1));

  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uPixelRatio: { value: renderer.getPixelRatio() },
    },
    transparent: true,
    depthWrite: false,
    depthTest: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      attribute vec3 aColor;
      attribute float aSize;
      attribute float aPhase;
      uniform float uTime;
      uniform float uPixelRatio;
      varying vec3 vColor;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mv;
        float tw = 0.62 + 0.38 * sin(uTime * (0.55 + aPhase * 1.4) + aPhase * 62.8);
        gl_PointSize = clamp(aSize * uPixelRatio * (0.9 + 0.25 * tw), 1.0, 7.0 * uPixelRatio);
        vColor = aColor * tw;
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vColor;
      void main() {
        float r = length(gl_PointCoord - 0.5) * 2.0;
        if (r > 1.0) discard;
        float glow = exp(-r * r * 6.0) + 0.25 * exp(-r * r * 2.0);
        gl_FragColor = vec4(vColor * glow, 1.0);
      }
    `,
  });

  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  pts.renderOrder = -12;
  scene.add(pts);
  return mat;
}
const starsMat = buildStars();

/* ----------------------------- aurora ----------------------------- */
function buildAuroraLayer({ z, y, w, h, rot, seed, colA, colB, alpha }) {
  const geo = new THREE.PlaneGeometry(w, h, 48, 8);
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uSeed: { value: seed },
      uAlpha: { value: alpha },
      uColA: { value: new THREE.Color(...colA) },
      uColB: { value: new THREE.Color(...colB) },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uSeed;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec3 p = position;
        float y = uv.y;
        p.x += sin(y * 5.2 + uTime * 0.26 + uSeed) * 1.5
             + sin(y * 2.3 - uTime * 0.17 + uSeed * 2.1) * 2.2;
        p.y += sin(uv.x * 4.6 + uTime * 0.22 + uSeed) * 0.5;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uSeed;
      uniform float uAlpha;
      uniform vec3 uColA;
      uniform vec3 uColB;
      varying vec2 vUv;
      void main() {
        float x = vUv.x;
        float y = vUv.y;
        float ribbon = smoothstep(0.02, 0.36, y) * (1.0 - smoothstep(0.6, 0.98, y));
        float rays = pow(0.5 + 0.5 * sin(
          x * 92.0 + uTime * 0.34 + sin(x * 11.0 + uTime * 0.19 + uSeed) * 3.0 + uSeed * 7.0
        ), 2.7);
        float slow = 0.5 + 0.5 * sin(x * 7.5 - uTime * 0.27 + uSeed * 1.8);
        float edge = smoothstep(0.0, 0.16, x) * (1.0 - smoothstep(0.84, 1.0, x));
        float a = ribbon * edge * mix(0.10, 0.58, rays) * mix(0.42, 1.0, slow) * uAlpha * 0.34;
        vec3 col = mix(uColA, uColB, smoothstep(0.04, 0.62, y + 0.13 * sin(x * 6.5 + uTime * 0.24)));
        float baseLine = exp(-pow((y - 0.14) * 12.0, 2.0)) * edge * mix(0.35, 1.0, slow) * uAlpha * 0.10;
        a += baseLine;
        gl_FragColor = vec4(col * (0.55 + 0.9 * a), a);
      }
    `,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(0, y, z);
  mesh.rotation.z = rot;
  mesh.renderOrder = -6;
  mesh.frustumCulled = false;
  scene.add(mesh);
  return mat;
}
const auroraMats = [
  buildAuroraLayer({ z: -27, y: 3.4, w: 66, h: 15.5, rot: 0.03, seed: 1.2, colA: [0.10, 0.30, 0.56], colB: [0.34, 0.58, 0.78], alpha: 0.66 }),
  buildAuroraLayer({ z: -20, y: 2.4, w: 52, h: 13.5, rot: -0.07, seed: 4.6, colA: [0.10, 0.42, 0.50], colB: [0.42, 0.74, 0.70], alpha: 0.54 }),
  buildAuroraLayer({ z: -15, y: 1.3, w: 42, h: 11, rot: 0.1, seed: 8.3, colA: [0.22, 0.34, 0.68], colB: [0.46, 0.64, 0.86], alpha: 0.4 }),
];

/* ----------------------- ground ice glow --------------------------- */
function buildGroundGlow() {
  const geo = new THREE.CircleGeometry(32, 64);
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      varying vec2 vUv;
      void main() {
        vec2 p = (vUv - 0.5) * 2.0;
        float r = length(p);
        float pool = pow(max(0.0, 1.0 - r), 2.6);
        float ripple = 0.5 + 0.5 * sin(r * 18.0 - uTime * 0.65);
        float ice = pool * (0.17 + 0.04 * ripple);
        vec3 col = mix(vec3(0.12, 0.42, 0.68), vec3(0.46, 0.76, 0.92), pool);
        gl_FragColor = vec4(col * ice, ice);
      }
    `,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(0, -6.05, 0);
  mesh.renderOrder = -4;
  scene.add(mesh);
  return mat;
}
const groundMat = buildGroundGlow();

/* ------------------------ particle tree ---------------------------- */
const Y_BASE = -5.8;
const Y_TOP = 5.9;
const TREE_H = Y_TOP - Y_BASE;
const MAX_R = 4.95;

function buildTree() {
  const rnd = mulberry32(20261225);
  const pos = [];
  const col = [];
  const size = [];
  const phase = [];
  const kind = [];

  const push = (x, y, z, c, brightness, s, k) => {
    pos.push(x, y, z);
    col.push(c[0] * brightness, c[1] * brightness, c[2] * brightness);
    size.push(s);
    phase.push(rnd());
    kind.push(k);
  };

  const pickNeedleColor = () => {
    const r = rnd();
    if (r < 0.22) return C.spruce;
    if (r < 0.48) return C.pine;
    if (r < 0.68) return C.glacier;
    if (r < 0.82) return C.ice;
    if (r < 0.93) return C.snow;
    if (r < 0.96) return C.jade;
    if (r < 0.988) return C.warm;
    return C.rose;
  };

  /* 1 · feathered fir boughs — the readable silhouette */
  const LEVELS = 36;
  for (let j = 0; j < LEVELS; j++) {
    const h = (j + 0.42) / LEVELS;
    const y0 = Y_BASE + h * TREE_H + (rnd() - 0.5) * 0.12;
    const env = MAX_R * Math.pow(1 - h, 0.86) + 0.12;
    const nBoughs = Math.max(7, Math.round(7.2 + 4.8 * (1 - h)));
    const rot = j * 2.39996 + h * 0.9;
    const topDim = 1 - 0.42 * sstep(0.76, 1.0, h);

    for (let b = 0; b < nBoughs; b++) {
      const a = rot + (b * TAU) / nBoughs + (rnd() - 0.5) * 0.24;
      const L = env * (0.76 + 0.26 * rnd());
      const bend = (rnd() - 0.5) * 0.55;
      const lift = (rnd() - 0.28) * 0.11;
      const droop = 0.05 + 0.09 * rnd();
      const K = 21;
      const M = 10;

      for (let k = 0; k < K; k++) {
        const u = 0.07 + (0.93 * (k + 0.5)) / K;
        const side = k % 2 === 0 ? 1 : -1;
        const th = a + bend * Math.pow(u, 1.5);
        const w = (0.05 + 0.27 * (1 - u)) * Math.sqrt(L) * (0.58 + 0.52 * rnd());
        const sinT = Math.sin(th);
        const cosT = Math.cos(th);

        for (let m = 0; m < M; m++) {
          const v = (m + 0.5) / M;
          const fwd = L * u + v * w * 0.28;
          const lat = side * v * w;
          const yy = y0 + L * lift * u - droop * L * Math.pow(u, 1.7) + v * w * 0.42;
          const x = sinT * fwd + cosT * lat + (rnd() - 0.5) * 0.06;
          const z = cosT * fwd - sinT * lat + (rnd() - 0.5) * 0.06;
          const y = yy + (rnd() - 0.5) * 0.07;
          const bright =
            (0.16 + 0.78 * Math.pow(u, 1.55)) * (0.36 + 0.64 * v) * (0.6 + 0.4 * rnd()) * topDim;
          push(x, y, z, pickNeedleColor(), bright, 0.95 + 0.85 * rnd(), 0);
        }

        // frost rim along the bough spine keeps every branch readable
        if (k % 2 === 0) {
          const u2 = 0.1 + (0.9 * (k + 0.5)) / K;
          const th2 = a + bend * Math.pow(u2, 1.5);
          const fwd2 = L * u2;
          const yy2 = y0 + L * lift * u2 - droop * L * Math.pow(u2, 1.7);
          const c2 = rnd() < 0.55 ? C.snow : rnd() < 0.82 ? C.ice : C.warm;
          push(
            Math.sin(th2) * fwd2,
            yy2 + 0.02,
            Math.cos(th2) * fwd2,
            c2,
            (0.28 + 0.72 * Math.pow(u2, 1.3)) * (0.8 + 0.3 * rnd()) * topDim,
            1.0 + 0.55 * rnd(),
            0
          );
        }
      }

      // occasional dew-bright tip
      if (rnd() < 0.4) {
        const u = 0.97;
        const th = a + bend * Math.pow(u, 1.5);
        const x = Math.sin(th) * L * u;
        const z = Math.cos(th) * L * u;
        const y = y0 + L * lift * u - droop * L * Math.pow(u, 1.7) + 0.1;
        push(x, y, z, rnd() < 0.72 ? C.snow : C.gold, 1.05 + rnd() * 0.75, 1.35 + rnd() * 1.0, 0);
      }
    }
  }

  /* 2 · interior frost mist — volume & soft cone glow */
  const MIST = 58000;
  for (let i = 0; i < MIST; i++) {
    const h = 1 - Math.pow(rnd(), 0.58);
    const a = rnd() * TAU;
    const y = Y_BASE + 0.15 + (TREE_H - 0.2) * h;
    const env = MAX_R * Math.pow(1 - h, 0.87) + 0.06;
    const whorl = Math.sin(y * 16 + 1.25 * Math.sin(5 * a + y) + 0.5 * Math.cos(a * 11));
    const R = env * (0.14 + 0.86 * Math.pow(rnd(), 0.56)) * (0.94 + 0.06 * whorl);
    const c = rnd() < 0.36 ? C.spruce : rnd() < 0.66 ? C.pine : rnd() < 0.88 ? C.glacier : C.ice;
    const bright = (0.05 + 0.22 * Math.pow(rnd(), 2.1)) * (0.74 + 0.28 * whorl);
    push(
      R * Math.sin(a),
      y + 0.03 * whorl,
      R * Math.cos(a),
      c,
      bright,
      0.62 + 0.66 * rnd(),
      1
    );
  }

  /* 2b · fuller frost skirt at the base */
  for (let i = 0; i < 2000; i++) {
    const h = Math.pow(rnd(), 2.1) * 0.3;
    const a = rnd() * TAU;
    const env = MAX_R * Math.pow(1 - h, 0.87) + 0.08;
    const R = env * (0.46 + 0.54 * rnd());
    const y = Y_BASE + 0.08 + h * TREE_H + (rnd() - 0.5) * 0.2 - 0.12 * rnd();
    push(
      R * Math.sin(a),
      y,
      R * Math.cos(a),
      pickNeedleColor(),
      (0.2 + 0.42 * rnd()) * (0.55 + 0.45 * Math.pow(R / env, 1.5)),
      0.95 + 0.8 * rnd(),
      0
    );
  }

  /* 3 · helical light garlands */
  const STRANDS = 3;
  const BEADS = 1050;
  for (let s = 0; s < STRANDS; s++) {
    for (let i = 0; i < BEADS; i++) {
      const t = i / (BEADS - 1);
      const y = Y_BASE + 0.26 + (TREE_H - 0.58) * t;
      const env = MAX_R * Math.pow(1 - t, 0.87);
      const R = env + 0.15 + 0.05 * Math.sin(t * 23 + s);
      const a = (s * TAU) / STRANDS + t * TAU * 2.1 + 0.34 * Math.sin(t * 7.5 + s * 1.7);
      const jitter = 0.05;
      const gold = rnd() < 0.72;
      const c = gold ? (rnd() < 0.45 ? C.warm : C.gold) : rnd() < 0.5 ? C.snow : C.ice;
      const bright = gold ? 0.82 + rnd() * 0.55 : 0.55 + rnd() * 0.42;
      push(
        R * Math.sin(a) + (rnd() - 0.5) * jitter,
        y + (rnd() - 0.5) * jitter,
        R * Math.cos(a) + (rnd() - 0.5) * jitter,
        c,
        bright,
        0.95 + rnd() * 0.62,
        2
      );
    }
  }

  /* 4 · hanging frost baubles */
  for (let i = 0; i < 46; i++) {
    const h = 0.04 + rnd() * 0.84;
    const y = Y_BASE + 0.45 + h * TREE_H * 0.93;
    const env = MAX_R * Math.pow(1 - h, 0.87) + 0.1;
    const a = rnd() * TAU;
    const R = env * (0.78 + 0.22 * rnd()) + 0.16;
    const pick = rnd();
    const c = pick < 0.44 ? C.gold : pick < 0.66 ? C.rose : pick < 0.88 ? C.ice : C.mint;
    const x = R * Math.sin(a);
    const z = R * Math.cos(a);
    const bright = 1.65 + rnd() * 1.05;
    const s = 2.8 + rnd() * 1.9;
    push(x, y, z, c, bright, s, 3);
    push(x, y, z, c, bright * 0.16, s * 2.3, 3);
  }

  /* 5 · warm trunk core */
  for (let i = 0; i < 900; i++) {
    const y = Y_BASE - 0.05 + rnd() * 2.4;
    const r = 0.16 * Math.pow(rnd(), 0.5);
    const a = rnd() * TAU;
    push(r * Math.sin(a), y, r * Math.cos(a), C.trunk, 0.08 + rnd() * 0.09, 1.1 + rnd() * 1.0, 5);
  }

  /* 6 · drifting frost dust halo */
  const DUST = 14000;
  for (let i = 0; i < DUST; i++) {
    const a = rnd() * TAU;
    const y = -6.8 + Math.pow(rnd(), 0.85) * 16.2;
    const R = 3.6 + Math.pow(rnd(), 0.62) * 7.2;
    const c = rnd() < 0.46 ? C.ice : rnd() < 0.72 ? C.snow : rnd() < 0.9 ? C.glacier : rnd() < 0.97 ? C.mint : C.gold;
    push(
      R * Math.sin(a),
      y,
      R * Math.cos(a),
      c,
      0.07 + Math.pow(rnd(), 2.0) * 0.3,
      0.72 + Math.pow(rnd(), 1.6) * 0.9,
      4
    );
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("aColor", new THREE.Float32BufferAttribute(col, 3));
  geo.setAttribute("aSize", new THREE.Float32BufferAttribute(size, 1));
  geo.setAttribute("aPhase", new THREE.Float32BufferAttribute(phase, 1));
  geo.setAttribute("aKind", new THREE.Float32BufferAttribute(kind, 1));

  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    depthTest: true,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uPulse: { value: -1 },
      uPixelRatio: { value: renderer.getPixelRatio() },
      uBrightness: { value: 0.95 },
    },
    vertexShader: /* glsl */ `
      attribute vec3 aColor;
      attribute float aSize;
      attribute float aPhase;
      attribute float aKind;
      uniform float uTime;
      uniform float uPulse;
      uniform float uPixelRatio;
      uniform float uBrightness;
      varying vec3 vColor;
      varying float vAlpha;

      void main() {
        vec3 p = position;
        float ph = aPhase;

        // breathing sway — stronger on floating dust, subtle on needles
        float amp = mix(0.018, 0.065, smoothstep(3.5, 4.1, aKind));
        float heightF = clamp(0.55 + p.y * 0.035, 0.2, 1.1);
        p.x += sin(uTime * 0.62 + p.y * 0.27 + ph * 6.283) * amp * heightF;
        p.z += cos(uTime * 0.51 + p.y * 0.23 + ph * 6.283) * amp * 0.82 * heightF;

        // slow orbit for ambient frost dust
        if (aKind > 3.5 && aKind < 4.5) {
          float ang = uTime * 0.028 + ph * 0.9;
          float cs = cos(ang), sn = sin(ang);
          p.xz = mat2(cs, -sn, sn, cs) * p.xz;
          p.y += sin(uTime * 0.42 + ph * 31.0) * 0.22;
        }

        // click pulse: a ring of light climbs the tree
        float pulse = 0.0;
        if (uPulse >= 0.0) {
          float front = -7.4 + uPulse * 13.6;
          float d = p.y - front;
          pulse = exp(-d * d * 1.35) * exp(-uPulse * 0.58);
          p.xz *= 1.0 + 0.048 * pulse;
          p.y += 0.09 * pulse * sin(ph * 34.0);
        }

        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;

        float speed = mix(1.35, 0.5, smoothstep(3.5, 4.1, aKind));
        float tw = 0.7 + 0.3 * sin(uTime * speed + ph * 39.0 + p.y * 1.15);
        float micro = 0.93 + 0.07 * sin(uTime * 7.1 + ph * 93.0);
        float boost = 1.0 + pulse * 1.35;
        float scale = 1.0 + pulse * 0.5;

        gl_PointSize = clamp(
          aSize * uPixelRatio * (52.0 / max(4.0, -mv.z)) * scale,
          1.0,
          46.0 * uPixelRatio
        );

        vColor = aColor * tw * micro * boost * uBrightness;
        vAlpha = mix(0.55, 1.0, tw);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vColor;
      varying float vAlpha;
      void main() {
        vec2 q = gl_PointCoord - 0.5;
        float r = length(q) * 2.0;
        if (r > 1.0) discard;
        float core = exp(-r * r * 9.0);
        float halo = exp(-r * r * 3.0) * 0.3;
        float glow = core + halo;
        gl_FragColor = vec4(vColor * glow * vAlpha, 1.0);
      }
    `,
  });

  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  points.renderOrder = 4;
  scene.add(points);

  const total = pos.length / 3;
  return { points, mat, total };
}
const tree = buildTree();

/* ---------------------------- top star ----------------------------- */
function makeStarTexture() {
  const s = 256;
  const cv = document.createElement("canvas");
  cv.width = s;
  cv.height = s;
  const ctx = cv.getContext("2d");
  const c = s / 2;
  ctx.globalCompositeOperation = "lighter";

  // soft halo
  const halo = ctx.createRadialGradient(c, c, 0, c, c, c);
  halo.addColorStop(0, "rgba(255,248,232,0.95)");
  halo.addColorStop(0.16, "rgba(255,232,190,0.52)");
  halo.addColorStop(0.42, "rgba(255,210,150,0.14)");
  halo.addColorStop(1, "rgba(255,200,130,0)");
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, s, s);

  // 4 long rays + 4 short diagonal rays
  const ray = (angle, length, width, strength) => {
    ctx.save();
    ctx.translate(c, c);
    ctx.rotate(angle);
    const g = ctx.createLinearGradient(-length, 0, length, 0);
    g.addColorStop(0, "rgba(255,244,220,0)");
    g.addColorStop(0.35, `rgba(255,246,228,${0.55 * strength})`);
    g.addColorStop(0.5, `rgba(255,255,250,${0.98 * strength})`);
    g.addColorStop(0.65, `rgba(255,246,228,${0.55 * strength})`);
    g.addColorStop(1, "rgba(255,244,220,0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-length, 0);
    ctx.quadraticCurveTo(0, -width, length, 0);
    ctx.quadraticCurveTo(0, width, -length, 0);
    ctx.fill();
    ctx.restore();
  };
  ray(0, 118, 3.2, 1.0);
  ray(Math.PI / 2, 108, 3.0, 1.0);
  ray(Math.PI / 4, 70, 2.2, 0.62);
  ray(-Math.PI / 4, 70, 2.2, 0.62);

  // core
  const core = ctx.createRadialGradient(c, c, 0, c, c, 26);
  core.addColorStop(0, "rgba(255,255,252,1)");
  core.addColorStop(0.35, "rgba(255,247,230,0.9)");
  core.addColorStop(1, "rgba(255,235,200,0)");
  ctx.fillStyle = core;
  ctx.fillRect(0, 0, s, s);

  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearFilter;
  return tex;
}

const starTex = makeStarTexture();
const starGroup = new THREE.Group();
starGroup.position.set(0, Y_TOP + 0.85, 0);
{
  const halo = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: starTex,
      color: 0xffe9c2,
      transparent: true,
      opacity: 0.2,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  halo.scale.set(7.2, 7.2, 1);
  halo.renderOrder = 9;
  starGroup.add(halo);

  const main = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: starTex,
      color: 0xfff3dd,
      transparent: true,
      opacity: 0.88,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  main.scale.set(3.4, 3.4, 1);
  main.renderOrder = 10;
  starGroup.add(main);
  starGroup.userData = { halo, main };
}
scene.add(starGroup);

// a few floating gold motes around the star
{
  const rnd = mulberry32(9912);
  const pos = new Float32Array(90 * 3);
  for (let i = 0; i < 90; i++) {
    const a = rnd() * TAU;
    const r = 0.8 + Math.pow(rnd(), 1.5) * 2.4;
    pos[i * 3] = Math.sin(a) * r;
    pos[i * 3 + 1] = Y_TOP + 0.85 + (rnd() - 0.5) * 2.0;
    pos[i * 3 + 2] = Math.cos(a) * r;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.PointsMaterial({
    color: 0xffdfae,
    size: 0.09,
    sizeAttenuation: true,
    transparent: true,
    opacity: 0.85,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const motes = new THREE.Points(geo, mat);
  motes.renderOrder = 9;
  scene.add(motes);
}

/* ------------------------------ snow ------------------------------- */
function buildSnow() {
  const rnd = mulberry32(77123);
  const N = 3200;
  const pos = new Float32Array(N * 3);
  const size = new Float32Array(N);
  const phase = new Float32Array(N);
  const speed = new Float32Array(N);

  for (let i = 0; i < N; i++) {
    pos[i * 3] = (rnd() - 0.5) * 48;
    pos[i * 3 + 1] = rnd() * 34;
    pos[i * 3 + 2] = -8 + rnd() * 21;
    size[i] = 1.05 + Math.pow(rnd(), 1.8) * 3.1;
    phase[i] = rnd();
    speed[i] = 0.55 + rnd() * 0.95;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.setAttribute("aSize", new THREE.BufferAttribute(size, 1));
  geo.setAttribute("aPhase", new THREE.BufferAttribute(phase, 1));
  geo.setAttribute("aSpeed", new THREE.BufferAttribute(speed, 1));

  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uPixelRatio: { value: renderer.getPixelRatio() },
    },
    vertexShader: /* glsl */ `
      attribute float aSize;
      attribute float aPhase;
      attribute float aSpeed;
      uniform float uTime;
      uniform float uPixelRatio;
      varying float vAlpha;
      void main() {
        vec3 p = position;
        float span = 36.0;
        float y = mod(p.y - uTime * (0.5 + aSpeed * 0.55) + 16.0, span) - 15.0;
        p.y = y;
        p.x += sin(uTime * 0.38 * aSpeed + aPhase * 34.0) * 1.15;
        p.z += cos(uTime * 0.27 * aSpeed + aPhase * 21.0) * 0.55;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        float distScale = clamp(22.0 / max(4.0, -mv.z), 0.5, 1.55);
        gl_PointSize = clamp(aSize * distScale * uPixelRatio, 1.0, 16.0 * uPixelRatio);
        float nearFade = smoothstep(3.0, 9.0, -mv.z);
        float tw = 0.72 + 0.28 * sin(uTime * 1.4 + aPhase * 50.0);
        vAlpha = (0.36 + 0.42 * aPhase) * nearFade * tw;
      }
    `,
    fragmentShader: /* glsl */ `
      varying float vAlpha;
      void main() {
        float r = length(gl_PointCoord - 0.5) * 2.0;
        if (r > 1.0) discard;
        float f = exp(-r * r * 3.4) * (1.0 - r);
        gl_FragColor = vec4(vec3(0.8, 0.92, 1.0) * f * vAlpha * 1.7, 1.0);
      }
    `,
  });

  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  pts.renderOrder = 8;
  scene.add(pts);
  return mat;
}
const snowMat = buildSnow();

/* ---------------------- near-lens bokeh snow ----------------------- */
function buildNearSnow() {
  const rnd = mulberry32(55219);
  const N = 70;
  const pos = new Float32Array(N * 3);
  const size = new Float32Array(N);
  const phase = new Float32Array(N);
  const speed = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    pos[i * 3] = (rnd() - 0.5) * 34;
    pos[i * 3 + 1] = rnd() * 28;
    pos[i * 3 + 2] = 9 + rnd() * 10;
    size[i] = 18 + rnd() * 26;
    phase[i] = rnd();
    speed[i] = 0.5 + rnd() * 0.7;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.setAttribute("aSize", new THREE.BufferAttribute(size, 1));
  geo.setAttribute("aPhase", new THREE.BufferAttribute(phase, 1));
  geo.setAttribute("aSpeed", new THREE.BufferAttribute(speed, 1));
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    depthTest: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uPixelRatio: { value: renderer.getPixelRatio() },
    },
    vertexShader: /* glsl */ `
      attribute float aSize;
      attribute float aPhase;
      attribute float aSpeed;
      uniform float uTime;
      uniform float uPixelRatio;
      varying float vAlpha;
      void main() {
        vec3 p = position;
        p.y = mod(p.y - uTime * (0.55 + aSpeed * 0.55) + 14.0, 30.0) - 13.0;
        p.x += sin(uTime * 0.28 * aSpeed + aPhase * 30.0) * 1.6;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = clamp(aSize * uPixelRatio * (17.0 / max(5.0, -mv.z)), 5.0, 72.0 * uPixelRatio);
        float edgeFade = smoothstep(-0.2, 0.55, abs(normalize(p).x)) * 0.5 + 0.5;
        vAlpha = (0.045 + 0.06 * aPhase) * edgeFade;
      }
    `,
    fragmentShader: /* glsl */ `
      varying float vAlpha;
      void main() {
        float r = length(gl_PointCoord - 0.5) * 2.0;
        if (r > 1.0) discard;
        float f = exp(-r * r * 2.4) * (1.0 - r) * (1.0 - r);
        gl_FragColor = vec4(vec3(0.78, 0.91, 1.0) * f * vAlpha * 2.2, 1.0);
      }
    `,
  });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  pts.renderOrder = 14;
  scene.add(pts);
  return mat;
}
const nearSnowMat = buildNearSnow();

/* --------------------------- click burst --------------------------- */
const BURST_N = 520;
const burst = {
  pos: new Float32Array(BURST_N * 3).fill(-999),
  col: new Float32Array(BURST_N * 3),
  size: new Float32Array(BURST_N),
  alpha: new Float32Array(BURST_N),
  vel: new Float32Array(BURST_N * 3),
  life: new Float32Array(BURST_N),
  maxLife: new Float32Array(BURST_N),
  cursor: 0,
};
{
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(burst.pos, 3));
  geo.setAttribute("aColor", new THREE.BufferAttribute(burst.col, 3));
  geo.setAttribute("aSize", new THREE.BufferAttribute(burst.size, 1));
  geo.setAttribute("aAlpha", new THREE.BufferAttribute(burst.alpha, 1));
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uPixelRatio: { value: renderer.getPixelRatio() } },
    vertexShader: /* glsl */ `
      attribute vec3 aColor;
      attribute float aSize;
      attribute float aAlpha;
      uniform float uPixelRatio;
      varying vec3 vColor;
      varying float vAlpha;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = clamp(aSize * uPixelRatio * (36.0 / max(4.0, -mv.z)), 1.0, 28.0 * uPixelRatio);
        vColor = aColor;
        vAlpha = aAlpha;
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vColor;
      varying float vAlpha;
      void main() {
        float r = length(gl_PointCoord - 0.5) * 2.0;
        if (r > 1.0) discard;
        float glow = exp(-r * r * 5.2) + 0.25 * exp(-r * r * 2.0);
        gl_FragColor = vec4(vColor * glow * vAlpha, 1.0);
      }
    `,
  });
  burst.points = new THREE.Points(geo, mat);
  burst.points.frustumCulled = false;
  burst.points.renderOrder = 12;
  scene.add(burst.points);
  burst.geo = geo;
  burst.rnd = mulberry32(8801);
  burst.colors = [C.snow, C.ice, C.mint, C.gold, C.warm, C.rose];
  burst.weights = [0.34, 0.26, 0.16, 0.13, 0.07, 0.04];
}

function spawnBurst() {
  const rnd = burst.rnd;
  for (let n = 0; n < 260; n++) {
    const i = burst.cursor % BURST_N;
    burst.cursor++;
    const a = rnd() * TAU;
    const yy = -4.8 + Math.pow(rnd(), 0.8) * 11.2;
    const envelope = MAX_R * Math.pow(1 - clamp((yy - Y_BASE) / TREE_H, 0, 1), 0.87) + 0.25;
    const rr = envelope * (0.3 + 0.8 * rnd());
    burst.pos[i * 3] = Math.sin(a) * rr;
    burst.pos[i * 3 + 1] = yy;
    burst.pos[i * 3 + 2] = Math.cos(a) * rr;

    const outSpeed = 1.0 + rnd() * 4.2;
    burst.vel[i * 3] = Math.sin(a) * outSpeed + (rnd() - 0.5) * 1.0;
    burst.vel[i * 3 + 1] = 0.7 + rnd() * 2.9;
    burst.vel[i * 3 + 2] = Math.cos(a) * outSpeed + (rnd() - 0.5) * 1.0;

    let pick = rnd();
    let c = burst.colors[0];
    for (let k = 0; k < burst.colors.length; k++) {
      pick -= burst.weights[k];
      if (pick <= 0) {
        c = burst.colors[k];
        break;
      }
    }
    const b = 1.6 + rnd() * 1.8;
    burst.col[i * 3] = c[0] * b;
    burst.col[i * 3 + 1] = c[1] * b;
    burst.col[i * 3 + 2] = c[2] * b;
    burst.size[i] = 1.5 + rnd() * 2.8;
    burst.maxLife[i] = 1.15 + rnd() * 1.6;
    burst.life[i] = burst.maxLife[i];
    burst.alpha[i] = 1.0;
  }
  pulseTime = 0;
}

function updateBurst(dt) {
  let active = false;
  const k = Math.exp(-1.45 * dt);
  for (let i = 0; i < BURST_N; i++) {
    if (burst.life[i] <= 0) continue;
    active = true;
    burst.life[i] -= dt;
    const o = i * 3;
    burst.vel[o] *= k;
    burst.vel[o + 1] = burst.vel[o + 1] * k - 0.55 * dt;
    burst.vel[o + 2] *= k;
    burst.pos[o] += burst.vel[o] * dt;
    burst.pos[o + 1] += burst.vel[o + 1] * dt;
    burst.pos[o + 2] += burst.vel[o + 2] * dt;
    const t = clamp(burst.life[i] / burst.maxLife[i], 0, 1);
    const tw = 0.65 + 0.35 * Math.sin(burst.life[i] * 26 + i * 3.1);
    burst.alpha[i] = Math.pow(t, 0.65) * tw;
    if (burst.life[i] <= 0) burst.alpha[i] = 0;
  }
  if (active) {
    burst.geo.attributes.position.needsUpdate = true;
    burst.geo.attributes.aColor.needsUpdate = true;
    burst.geo.attributes.aSize.needsUpdate = true;
    burst.geo.attributes.aAlpha.needsUpdate = true;
  }
}

/* ----------------------------- camera ------------------------------ */
const TARGET = new THREE.Vector3(0, 0.35, 0);
const BASE_RADIUS = 29.4;
function fitRadiusForAspect(aspect = camera.aspect) {
  return clamp(BASE_RADIUS * Math.max(1, 0.73 / aspect), BASE_RADIUS, 49);
}
const initialRadius = fitRadiusForAspect();
let lastFitRadius = initialRadius;
let userZoomed = false;
const orbit = {
  theta: 0.36,
  phi: 1.455,
  radius: initialRadius,
  targetTheta: 0.36,
  targetPhi: 1.455,
  targetRadius: initialRadius,
  auto: !NO_AUTO && !window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  inertiaTheta: 0,
  inertiaPhi: 0,
};
if (params.has("theta")) {
  const v = parseFloat(params.get("theta"));
  if (Number.isFinite(v)) orbit.theta = orbit.targetTheta = v;
}
if (params.has("phi")) {
  const v = clamp(parseFloat(params.get("phi")), 1.18, 1.62);
  if (Number.isFinite(v)) orbit.phi = orbit.targetPhi = v;
}
if (params.has("zoom")) {
  const v = clamp(parseFloat(params.get("zoom")), 16, 50);
  if (Number.isFinite(v)) {
    orbit.radius = orbit.targetRadius = v;
    userZoomed = true;
  }
}
const HOME = { theta: 0.36, phi: 1.455, get radius() { return fitRadiusForAspect(); } };

function updateCamera(dt) {
  if (!dragging) {
    if (Math.abs(orbit.inertiaTheta) > 0.0002 || Math.abs(orbit.inertiaPhi) > 0.0002) {
      orbit.targetTheta += orbit.inertiaTheta * dt;
      orbit.targetPhi = clamp(orbit.targetPhi + orbit.inertiaPhi * dt, 1.18, 1.62);
      const decay = Math.exp(-4.4 * dt);
      orbit.inertiaTheta *= decay;
      orbit.inertiaPhi *= decay;
    }
    if (orbit.auto) orbit.targetTheta += 0.095 * dt;
  }
  const k = 1 - Math.exp(-7.5 * dt);
  orbit.theta = lerp(orbit.theta, orbit.targetTheta, k);
  orbit.phi = lerp(orbit.phi, orbit.targetPhi, k);
  orbit.radius = lerp(orbit.radius, orbit.targetRadius, 1 - Math.exp(-5.5 * dt));

  const sinP = Math.sin(orbit.phi);
  camera.position.set(
    TARGET.x + orbit.radius * sinP * Math.sin(orbit.theta),
    TARGET.y + orbit.radius * Math.cos(orbit.phi),
    TARGET.z + orbit.radius * sinP * Math.cos(orbit.theta)
  );
  camera.lookAt(TARGET);
}

/* --------------------------- interaction --------------------------- */
let dragging = false;
let lastX = 0;
let lastY = 0;
let downX = 0;
let downY = 0;
let downT = 0;
let moved = 0;
let lastMoveT = 0;
let lastDx = 0;
let lastDy = 0;
let pulseTime = -1;
const pointers = new Map();
let pinchDist = 0;

function onPointerDown(e) {
  if (e.button !== undefined && e.button !== 0) return;
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  canvas.setPointerCapture?.(e.pointerId);
  if (pointers.size === 1) {
    dragging = true;
    lastX = downX = e.clientX;
    lastY = downY = e.clientY;
    downT = performance.now();
    lastMoveT = downT;
    moved = 0;
    lastDx = 0;
    lastDy = 0;
    orbit.inertiaTheta = 0;
    orbit.inertiaPhi = 0;
    canvas.classList.add("is-dragging");
  } else if (pointers.size === 2) {
    const [a, b] = [...pointers.values()];
    pinchDist = Math.hypot(a.x - b.x, a.y - b.y);
    moved = 999;
  }
}

function onPointerMove(e) {
  if (!pointers.has(e.pointerId)) return;
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

  if (pointers.size === 2) {
    const [a, b] = [...pointers.values()];
    const d = Math.hypot(a.x - b.x, a.y - b.y);
    if (pinchDist > 0) {
      orbit.targetRadius = clamp(orbit.targetRadius * (pinchDist / d), 16, 50);
      userZoomed = true;
    }
    pinchDist = d;
    return;
  }
  if (!dragging) return;

  const bx = e.clientX;
  const by = e.clientY;
  const dx = bx - lastX;
  const dy = by - lastY;
  lastX = bx;
  lastY = by;
  moved += Math.abs(dx) + Math.abs(dy);

  if (moved > 4) {
    orbit.targetTheta -= dx * 0.0048;
    orbit.targetPhi = clamp(orbit.targetPhi - dy * 0.0032, 1.18, 1.62);
    const now = performance.now();
    const dt = Math.max(6, now - lastMoveT) / 1000;
    lastDx = dx;
    lastDy = dy;
    lastMoveT = now;
    orbit.inertiaTheta = lerp(orbit.inertiaTheta, (-dx * 0.0048) / dt, 0.35);
    orbit.inertiaPhi = lerp(orbit.inertiaPhi, (-dy * 0.0032) / dt, 0.35);
  }
}

function endPointer(e) {
  if (!pointers.has(e.pointerId)) return;
  pointers.delete(e.pointerId);

  if (pointers.size < 2) pinchDist = 0;

  if (pointers.size === 0) {
    const wasDragging = dragging;
    dragging = false;
    canvas.classList.remove("is-dragging");
    const now = performance.now();
    const quick = now - downT < 420;
    const still = moved < 8;

    if (wasDragging && quick && still) {
      spawnBurst();
      orbit.inertiaTheta = 0;
      orbit.inertiaPhi = 0;
    } else if (now - lastMoveT > 90) {
      orbit.inertiaTheta = 0;
      orbit.inertiaPhi = 0;
    }
  } else if (pointers.size === 1) {
    const p = [...pointers.values()][0];
    lastX = p.x;
    lastY = p.y;
    moved = 999;
  }
}

canvas.addEventListener("pointerdown", onPointerDown);
canvas.addEventListener("pointermove", onPointerMove);
canvas.addEventListener("pointerup", endPointer);
canvas.addEventListener("pointercancel", endPointer);

canvas.addEventListener(
  "wheel",
  (e) => {
    e.preventDefault();
    orbit.targetRadius = clamp(orbit.targetRadius * Math.exp(e.deltaY * 0.00078), 16, 50);
    userZoomed = true;
  },
  { passive: false }
);

canvas.addEventListener("contextmenu", (e) => e.preventDefault());

/* ------------------------------ UI --------------------------------- */
const btnRotate = document.getElementById("btn-rotate");
const btnHide = document.getElementById("btn-hide");
const peek = document.getElementById("peek");
const metaLine = document.getElementById("meta-line");

function syncRotateBtn() {
  btnRotate?.classList.toggle("is-on", orbit.auto);
  if (btnRotate) btnRotate.setAttribute("aria-pressed", String(orbit.auto));
}
function toggleAuto() {
  orbit.auto = !orbit.auto;
  syncRotateBtn();
}
function setPure(v) {
  document.body.classList.toggle("pure", v);
  if (btnHide) btnHide.textContent = v ? "显示界面" : "隐藏界面";
}
function resetView() {
  orbit.targetTheta = orbit.theta + Math.atan2(Math.sin(HOME.theta - orbit.theta), Math.cos(HOME.theta - orbit.theta));
  orbit.targetPhi = HOME.phi;
  orbit.targetRadius = HOME.radius;
  userZoomed = false;
  orbit.inertiaTheta = 0;
  orbit.inertiaPhi = 0;
}

btnRotate?.addEventListener("click", toggleAuto);
btnHide?.addEventListener("click", () => setPure(true));
peek?.addEventListener("click", () => setPure(false));

window.addEventListener("keydown", (e) => {
  if (e.repeat) return;
  if (e.code === "Space") {
    e.preventDefault();
    toggleAuto();
  } else if (e.code === "KeyH") {
    setPure(!document.body.classList.contains("pure"));
  } else if (e.code === "KeyR") {
    resetView();
  } else if (e.code === "Enter") {
    spawnBurst();
  }
});

if (PURE) setPure(true);
if (window.matchMedia("(pointer: coarse)").matches) {
  const hz = document.getElementById("hint-zoom");
  if (hz) hz.innerHTML = "<b>双指</b>拉近拉远";
}
syncRotateBtn();
if (metaLine) {
  const count = tree.total + 3200 + 1700;
  metaLine.textContent = `约 ${Math.round((count / 10000) * 10) / 10} 万粒子 · Three.js 实时渲染 · MIT 开源`;
}

/* ----------------------------- resize ------------------------------ */
function onResize() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  const wasDefaultZoom = !userZoomed || Math.abs(orbit.targetRadius - lastFitRadius) < 0.75;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  lastFitRadius = fitRadiusForAspect();
  if (wasDefaultZoom) {
    orbit.targetRadius = lastFitRadius;
    if (!userZoomed) orbit.radius = lastFitRadius;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, DPR_CAP));
  renderer.setSize(w, h, false);
  composer.setPixelRatio(renderer.getPixelRatio());
  composer.setSize(w, h);
  const pr = renderer.getPixelRatio();
  tree.mat.uniforms.uPixelRatio.value = pr;
  starsMat.uniforms.uPixelRatio.value = pr;
  snowMat.uniforms.uPixelRatio.value = pr;
  nearSnowMat.uniforms.uPixelRatio.value = pr;
  burst.points.material.uniforms.uPixelRatio.value = pr;
}
window.addEventListener("resize", onResize);

/* ------------------------------ loop ------------------------------- */
let last = performance.now();
let elapsed = 0;
let frames = 0;
let started = false;

function frame(now) {
  requestAnimationFrame(frame);
  const rawDt = (now - last) / 1000;
  last = now;
  const dt = clamp(rawDt, 0.001, 0.05);
  elapsed += dt;

  if (pulseTime >= 0) {
    pulseTime += dt;
    if (pulseTime > 2.6) pulseTime = -1;
  }

  tree.mat.uniforms.uTime.value = elapsed;
  tree.mat.uniforms.uPulse.value = pulseTime;
  starsMat.uniforms.uTime.value = elapsed;
  snowMat.uniforms.uTime.value = elapsed;
  nearSnowMat.uniforms.uTime.value = elapsed;
  groundMat.uniforms.uTime.value = elapsed;
  for (const m of auroraMats) m.uniforms.uTime.value = elapsed;

  // star breathing + slow rotation
  const starPulse = 0.92 + 0.08 * Math.sin(elapsed * 1.7);
  starGroup.userData.main.scale.setScalar(3.4 * starPulse);
  starGroup.userData.halo.scale.setScalar(7.2 * (0.94 + 0.06 * Math.sin(elapsed * 1.17 + 1.2)));
  starGroup.userData.main.material.rotation = elapsed * 0.055;
  starGroup.userData.halo.material.rotation = -elapsed * 0.025;
  starGroup.position.y = Y_TOP + 0.85 + Math.sin(elapsed * 0.9) * 0.04;

  updateBurst(dt);
  updateCamera(dt);
  composer.render();

  frames++;
  if (!started && frames >= 2) {
    started = true;
    if (NO_VEIL) {
      document.getElementById("veil")?.remove();
    } else {
      setTimeout(() => document.getElementById("veil")?.classList.add("is-done"), 260);
      setTimeout(() => document.getElementById("veil")?.remove(), 1900);
    }
  }
}
requestAnimationFrame(frame);

/* test / recording hook */
window.__STARDUST__ = {
  total: tree.total + 3200 + 1700,
  treeTotal: tree.total,
  setView(theta, phi, radius) {
    if (Number.isFinite(theta)) orbit.theta = orbit.targetTheta = theta;
    if (Number.isFinite(phi)) orbit.phi = orbit.targetPhi = clamp(phi, 1.18, 1.62);
    if (Number.isFinite(radius)) {
      orbit.radius = orbit.targetRadius = clamp(radius, 16, 50);
      userZoomed = true;
    }
    orbit.inertiaTheta = 0;
    orbit.inertiaPhi = 0;
  },
  setAuto(v) {
    orbit.auto = !!v;
    syncRotateBtn();
  },
  burst: spawnBurst,
  state() {
    return {
      theta: orbit.theta,
      phi: orbit.phi,
      radius: orbit.radius,
      auto: orbit.auto,
      total: tree.total + 3200 + 1700,
      burstActive: Array.from(burst.life).filter((v) => v > 0).length,
      drawingBuffer: [renderer.domElement.width, renderer.domElement.height],
      calls: renderer.info.render.calls,
    };
  },
};
