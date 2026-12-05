import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

// Procedural hero objects for the three slides: a midnight clock, a gospel microphone,
// a sparkling flute. Everything is built in code: no model files to load.

const CHAMPAGNE = new THREE.Color("#e6d2a8");
const GOLD = new THREE.Color("#c8a36a");
const TERRA = new THREE.Color("#c9663f");

type Fadeable = { mat: THREE.Material & { opacity: number }; base: number };

export type Stage = {
  setSlide: (i: number) => void;
  setPointer: (x: number, y: number) => void;
  setPlaying: (playing: boolean) => void;
  resize: () => void;
  dispose: () => void;
};

function fadeables(root: THREE.Object3D): Fadeable[] {
  const out: Fadeable[] = [];
  root.traverse((o) => {
    const m = (o as THREE.Mesh).material as (THREE.Material & { opacity: number }) | undefined;
    if (m && !out.some((f) => f.mat === m)) {
      m.transparent = true;
      out.push({ mat: m, base: m.opacity });
    }
  });
  return out;
}

const metal = (color: THREE.Color, rough = 0.28) =>
  new THREE.MeshStandardMaterial({ color, metalness: 1, roughness: rough, envMapIntensity: 1.1 });

function buildClock() {
  const g = new THREE.Group();
  const gold = metal(GOLD, 0.22);
  const bezel = new THREE.Mesh(new THREE.TorusGeometry(1.35, 0.085, 48, 160), gold);
  g.add(bezel);
  const inner = new THREE.Mesh(new THREE.TorusGeometry(1.2, 0.018, 16, 160), metal(CHAMPAGNE, 0.35));
  g.add(inner);

  const face = new THREE.Mesh(
    new THREE.CircleGeometry(1.29, 96),
    new THREE.MeshPhysicalMaterial({ color: "#0d0b0a", roughness: 0.18, metalness: 0.2, clearcoat: 1, clearcoatRoughness: 0.12 }),
  );
  face.position.z = -0.03;
  g.add(face);

  const tickMat = metal(CHAMPAGNE, 0.3);
  for (let i = 0; i < 60; i++) {
    const major = i % 5 === 0;
    const top = i === 0;
    const tick = new THREE.Mesh(
      new THREE.BoxGeometry(top ? 0.05 : major ? 0.03 : 0.012, top ? 0.24 : major ? 0.16 : 0.06, 0.02),
      top ? metal(TERRA, 0.3) : tickMat,
    );
    const a = (i / 60) * Math.PI * 2;
    const r = top ? 1.02 : major ? 1.05 : 1.1;
    tick.position.set(Math.sin(a) * r, Math.cos(a) * r, 0);
    tick.rotation.z = -a;
    g.add(tick);
  }

  const hand = (len: number, w: number, mat: THREE.Material, z: number) => {
    const pivot = new THREE.Group();
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, len, 0.02), mat);
    m.position.y = len / 2 - 0.08;
    pivot.add(m);
    pivot.position.z = z;
    g.add(pivot);
    return pivot;
  };
  const hour = hand(0.62, 0.055, metal(CHAMPAGNE, 0.25), 0.02);
  const minute = hand(0.95, 0.035, metal(CHAMPAGNE, 0.2), 0.04);
  const second = hand(1.08, 0.012, new THREE.MeshStandardMaterial({ color: TERRA, emissive: TERRA, emissiveIntensity: 0.5 }), 0.06);
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.05, 32), gold);
  cap.rotation.x = Math.PI / 2;
  cap.position.z = 0.08;
  g.add(cap);

  g.rotation.set(-0.12, -0.42, 0);
  return {
    group: g,
    tick(t: number) {
      // A minute before midnight, sweeping toward twelve.
      const s = (t * 0.9) % 60;
      second.rotation.z = -(s / 60) * Math.PI * 2;
      minute.rotation.z = -((59 + s / 60) / 60) * Math.PI * 2;
      hour.rotation.z = -((11 + (59 + s / 60) / 60) / 12) * Math.PI * 2;
    },
  };
}

function buildMicrophone() {
  const g = new THREE.Group();
  const chrome = metal(CHAMPAGNE, 0.18);
  const dark = new THREE.MeshStandardMaterial({ color: "#151210", metalness: 0.6, roughness: 0.45 });

  // Grille: a capsule of rings and meridians around a dark core.
  const core = new THREE.Mesh(new THREE.SphereGeometry(0.58, 48, 32), dark);
  core.scale.set(1, 1.22, 1);
  core.position.y = 0.55;
  g.add(core);
  for (let i = 1; i < 14; i++) {
    const v = i / 14;
    const y = Math.cos(v * Math.PI) * 0.7;
    const r = Math.sin(v * Math.PI) * 0.6;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.011, 8, 80), chrome);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.55 + y;
    g.add(ring);
  }
  for (let i = 0; i < 12; i++) {
    const mer = new THREE.Mesh(new THREE.TorusGeometry(0.6, 0.009, 8, 80, Math.PI), chrome);
    mer.scale.set(1, 1.17, 1);
    mer.rotation.y = (i / 12) * Math.PI;
    mer.rotation.z = -Math.PI / 2;
    mer.position.y = 0.55;
    g.add(mer);
  }
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.47, 0.47, 0.12, 64), metal(TERRA, 0.32));
  band.position.y = -0.08;
  g.add(band);

  // Body: a lathe that tapers to the handle.
  const pts = [
    new THREE.Vector2(0.001, -1.9),
    new THREE.Vector2(0.17, -1.9),
    new THREE.Vector2(0.2, -1.7),
    new THREE.Vector2(0.22, -0.9),
    new THREE.Vector2(0.34, -0.45),
    new THREE.Vector2(0.45, -0.18),
    new THREE.Vector2(0.45, -0.1),
    new THREE.Vector2(0.001, -0.1),
  ];
  const body = new THREE.Mesh(new THREE.LatheGeometry(pts, 96), metal(GOLD, 0.24));
  g.add(body);
  for (const y of [-1.25, -1.35]) {
    const groove = new THREE.Mesh(new THREE.TorusGeometry(0.215, 0.012, 8, 64), dark);
    groove.rotation.x = Math.PI / 2;
    groove.position.y = y;
    g.add(groove);
  }

  g.position.y = 0.3;
  g.rotation.set(0.08, 0, -0.32);
  return { group: g, tick(t: number) { g.rotation.y = Math.sin(t * 0.35) * 0.35; } };
}

function buildFlute() {
  const g = new THREE.Group();
  const outer: THREE.Vector2[] = [];
  // Foot, stem, bowl, rim: one continuous profile.
  const profile: [number, number][] = [
    [0.001, -1.6], [0.52, -1.6], [0.55, -1.57], [0.12, -1.48], [0.045, -1.35], [0.04, -0.55],
    [0.06, -0.42], [0.18, -0.32], [0.3, -0.05], [0.36, 0.5], [0.385, 1.05], [0.39, 1.5],
  ];
  for (const [x, y] of profile) outer.push(new THREE.Vector2(x, y));
  // Clear glass on a transparent canvas: reflections and a fresnel edge, no refraction pass.
  const glass = new THREE.MeshPhysicalMaterial({
    color: "#fff4e0",
    metalness: 0,
    roughness: 0.05,
    clearcoat: 1,
    clearcoatRoughness: 0.02,
    specularIntensity: 1,
    envMapIntensity: 2.4,
    opacity: 0.16,
    transparent: true,
    depthWrite: false,
    side: THREE.FrontSide,
  });
  const glassMesh = new THREE.Mesh(new THREE.LatheGeometry(outer, 128), glass);
  glassMesh.renderOrder = 2;
  g.add(glassMesh);
  // Solid stem and foot catch the light the way real glass does at its thick parts.
  const stemPts = profile.slice(0, 7).map(([x, y]) => new THREE.Vector2(x * 0.98, y));
  const stem = new THREE.Mesh(
    new THREE.LatheGeometry(stemPts, 96),
    new THREE.MeshPhysicalMaterial({ color: "#f3e6cf", roughness: 0.08, clearcoat: 1, envMapIntensity: 2, opacity: 0.42, transparent: true }),
  );
  g.add(stem);

  const liquidPts = [
    [0.001, -0.3], [0.16, -0.26], [0.27, -0.03], [0.33, 0.5], [0.352, 0.95], [0.001, 0.95],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  const liquid = new THREE.Mesh(
    new THREE.LatheGeometry(liquidPts, 96),
    new THREE.MeshPhysicalMaterial({
      color: "#e3b867",
      emissive: "#8a5418",
      emissiveIntensity: 0.55,
      roughness: 0.12,
      clearcoat: 1,
      envMapIntensity: 1.4,
      opacity: 0.9,
    }),
  );
  liquid.renderOrder = 1;
  g.add(liquid);

  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.39, 0.006, 8, 96), metal(CHAMPAGNE, 0.2));
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 1.5;
  g.add(rim);

  // Bubbles rising through the liquid.
  const N = 70;
  const bubbles = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.014, 8, 6),
    new THREE.MeshStandardMaterial({ color: "#fff3d6", emissive: "#fff0c8", emissiveIntensity: 0.6, roughness: 0.2, opacity: 0.9 }),
    N,
  );
  const seeds = Array.from({ length: N }, () => ({
    a: Math.random() * Math.PI * 2,
    r: Math.random() * 0.22,
    speed: 0.25 + Math.random() * 0.35,
    off: Math.random(),
    s: 0.6 + Math.random() * 0.9,
  }));
  g.add(bubbles);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const pos = new THREE.Vector3();
  const sc = new THREE.Vector3();

  g.position.y = -0.05;
  g.rotation.z = 0.06;
  return {
    group: g,
    tick(t: number) {
      g.rotation.y = t * 0.18;
      seeds.forEach((b, i) => {
        const p = (b.off + t * b.speed * 0.25) % 1;
        const y = -0.22 + p * 1.15;
        const widen = 0.55 + p * 0.5;
        pos.set(Math.cos(b.a + p * 2) * b.r * widen, y, Math.sin(b.a + p * 2) * b.r * widen);
        sc.setScalar(b.s * (0.6 + p * 0.6));
        m.compose(pos, q, sc);
        bubbles.setMatrixAt(i, m);
      });
      bubbles.instanceMatrix.needsUpdate = true;
    },
  };
}

function glowTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const ctx = c.getContext("2d")!;
  const grd = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
  grd.addColorStop(0, "rgba(201,102,63,0.55)");
  grd.addColorStop(0.35, "rgba(201,102,63,0.16)");
  grd.addColorStop(1, "rgba(201,102,63,0)");
  ctx.fillStyle = grd;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createStage(canvas: HTMLCanvasElement, opts: { reducedMotion: boolean }): Stage {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = env;
  scene.environmentIntensity = 0.55;

  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
  camera.position.set(0, 0.1, 7.2);

  // Studio light: champagne key from above left, terracotta rim from behind right.
  const key = new THREE.SpotLight("#ffe8c4", 70, 20, 0.55, 0.7, 1.6);
  key.position.set(-3.2, 4.5, 4);
  scene.add(key);
  const rim = new THREE.PointLight(TERRA, 38, 12, 1.6);
  rim.position.set(3, 1.2, -2.6);
  scene.add(rim);
  const fill = new THREE.PointLight("#f4dcae", 6, 12, 2);
  fill.position.set(2.5, -1.5, 3.5);
  scene.add(fill);
  scene.add(new THREE.AmbientLight("#2a201a", 0.6));

  const glow = new THREE.Mesh(
    new THREE.PlaneGeometry(6, 6),
    new THREE.MeshBasicMaterial({ map: glowTexture(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }),
  );
  glow.position.set(0.4, 0, -2.5);
  scene.add(glow);

  const rig = new THREE.Group();
  scene.add(rig);

  const objects = [buildClock(), buildMicrophone(), buildFlute()].map((o) => {
    rig.add(o.group);
    return { ...o, fade: fadeables(o.group), v: 0, baseRot: o.group.rotation.clone(), baseY: o.group.position.y };
  });
  objects[0].v = 1;

  let active = 0;
  let pointer = { x: 0, y: 0 };
  const smooth = { x: 0, y: 0 };
  let playing = true;
  let visible = true;
  let raf = 0;
  const clock = new THREE.Clock();
  let t = 0;

  const resize = () => {
    const { clientWidth: w, clientHeight: h } = canvas;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // Keep the object a constant size against the shorter side.
    camera.position.z = w / h < 0.9 ? 8.6 : 7.2;
    camera.updateProjectionMatrix();
  };

  const frame = () => {
    raf = 0;
    const dt = Math.min(clock.getDelta(), 0.05);
    if (playing && !opts.reducedMotion) t += dt;

    smooth.x += (pointer.x - smooth.x) * 0.06;
    smooth.y += (pointer.y - smooth.y) * 0.06;
    rig.rotation.y = smooth.x * 0.28;
    rig.rotation.x = -smooth.y * 0.14;

    let settling = Math.abs(pointer.x - smooth.x) + Math.abs(pointer.y - smooth.y) > 0.001;
    objects.forEach((o, i) => {
      const target = i === active ? 1 : 0;
      const k = opts.reducedMotion ? 1 : 1 - Math.pow(0.0009, dt);
      o.v += (target - o.v) * k;
      if (Math.abs(target - o.v) > 0.002) settling = true;
      else o.v = target;
      const e = o.v;
      o.group.visible = e > 0.002;
      o.group.scale.setScalar((0.82 + 0.18 * e) * (i === 1 ? 0.84 : i === 2 ? 0.92 : 1));
      o.group.position.y = o.baseY + (1 - e) * (i === active ? -0.35 : 0.35);
      o.fade.forEach((f) => (f.mat.opacity = f.base * e));
      if (o.group.visible) o.tick(t);
      o.group.rotation.x = o.baseRot.x;
      if (i === 0) o.group.rotation.y = o.baseRot.y + (1 - e) * 0.8 + Math.sin(t * 0.3) * 0.12;
    });
    glow.material.opacity = 0.85 + Math.sin(t * 0.8) * 0.15;

    renderer.render(scene, camera);
    if (visible && (playing || settling) && !opts.reducedMotion) raf = requestAnimationFrame(frame);
    else if (visible && settling) raf = requestAnimationFrame(frame);
  };

  const kick = () => {
    if (!raf && visible) {
      clock.getDelta();
      raf = requestAnimationFrame(frame);
    }
  };

  const io = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting && document.visibilityState === "visible";
    if (visible) kick();
  });
  io.observe(canvas);
  const onVis = () => {
    visible = document.visibilityState === "visible";
    if (visible) kick();
  };
  document.addEventListener("visibilitychange", onVis);

  resize();
  kick();

  return {
    setSlide(i) {
      active = i;
      kick();
    },
    setPointer(x, y) {
      pointer = { x, y };
      kick();
    },
    setPlaying(p) {
      playing = p;
      kick();
    },
    resize() {
      resize();
      kick();
    },
    dispose() {
      cancelAnimationFrame(raf);
      io.disconnect();
      document.removeEventListener("visibilitychange", onVis);
      scene.traverse((o) => {
        const mesh = o as THREE.Mesh;
        mesh.geometry?.dispose();
        const mat = mesh.material as THREE.Material | undefined;
        mat?.dispose();
      });
      env.dispose();
      pmrem.dispose();
      renderer.dispose();
    },
  };
}
