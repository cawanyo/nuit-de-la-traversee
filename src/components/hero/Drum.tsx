"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Icon } from "../Icon";
import { PHOTOS } from "./photos";

/*
 * An endless 3D drum of square photos that turns on its own, forever, on a critically damped
 * spring. On large screens the cylinder lies across the screen and the photos climb a column;
 * below 1024 px it stands upright and the photos pass in a row.
 * Page scroll, drag (mouse and pen; touch too in the row layout) and the arrow keys turn it too;
 * nothing snaps. Drawn with WebGL2, or with CSS 3D transforms when WebGL2 is missing (?css to test).
 *
 * Geometry follows a 282 px cover on a 698 px radius seen from 1510 px, scaled to the stage.
 */

const N = PHOTOS.length;
const STEP = 360 / N;
const RATIO_R = 698 / 282;
const RATIO_D = 1510 / 282;
const OMEGA = 8.5;
const PLACEHOLDER = [0.102, 0.094, 0.086]; // --color-ink-2
const REST = STEP * 0.15; // rests just off a cover, so the neighbours show different tilts
const AUTO_SPEED = STEP / 3.6; // one photo every 3.6 s
const RESUME_MS = 2500; // after a drag or a key press, autoplay picks up again
const ROW_QUERY = "(max-width: 1023.98px)";

type Layout = { w: number; h: number; s: number; r: number; d: number; dpr: number; row: boolean };

function layout(el: HTMLElement): Layout {
  const w = el.clientWidth;
  const h = el.clientHeight;
  const row = window.matchMedia(ROW_QUERY).matches;
  const s = Math.max(120, row ? Math.min(h * 0.8, w * 0.46) : Math.min(h * 0.5, w * 0.7));
  return { w, h, s, r: s * RATIO_R, d: s * RATIO_D, dpr: Math.min(window.devicePixelRatio || 1, 2), row };
}

const rad = (deg: number) => (deg * Math.PI) / 180;
const faceAway = (theta: number, l: Layout) => Math.cos(rad(theta)) * (l.d + l.r) <= l.r;

/* ───────── Motion: one angle following a target on a spring, the target drifting on its own ───────── */

function createMotion(reduced: boolean, onChange: () => void) {
  const m = {
    angle: reduced ? REST : REST - 60,
    target: REST,
    vel: 0,
    dragging: false,
    raf: 0,
    last: 0,
    /** Autoplay wanted (the pause button). */
    auto: !reduced,
    /** Reasons to hold autoplay for now: hover, focus, off screen. */
    holds: new Set<string>(),
    holdUntil: 0,
  };
  const autoplaying = () => m.auto && m.holds.size === 0 && !m.dragging && performance.now() >= m.holdUntil;

  const tick = (now: number) => {
    m.raf = 0;
    if (m.dragging) return;
    let dt = Math.min((now - (m.last || now)) / 1000, 0.064);
    m.last = now;
    const auto = autoplaying();
    if (auto) m.target += AUTO_SPEED * dt;
    while (dt > 0) {
      const h = Math.min(dt, 0.004);
      m.vel += (OMEGA * OMEGA * (m.target - m.angle) - 2 * OMEGA * m.vel) * h;
      m.angle += m.vel * h;
      dt -= h;
    }
    const settled = Math.abs(m.target - m.angle) < 0.0005 && Math.abs(m.vel) < 0.01;
    if (settled) {
      m.angle = m.target;
      m.vel = 0;
    }
    onChange();
    // Keep running while autoplaying, while moving, or while waiting for autoplay to resume.
    const waiting = m.auto && m.holds.size === 0 && performance.now() < m.holdUntil;
    if (!settled || auto || waiting) m.raf = requestAnimationFrame(tick);
    else m.last = 0;
  };
  const wake = () => {
    if (reduced) {
      m.angle = m.target;
      m.vel = 0;
      onChange();
    } else if (!m.raf) m.raf = requestAnimationFrame(tick);
  };
  return { m, wake, stop: () => cancelAnimationFrame(m.raf) };
}

/* ───────── WebGL2 renderer ───────── */

const VS = `#version 300 es
in vec2 aPos;
uniform float uTheta, uS, uR, uD, uFlip, uRow;
uniform vec2 uCenter, uSize;
out vec2 vUv;
void main() {
  float x = aPos.x * uS, y = aPos.y * uS;
  bool row = uRow > 0.5;
  // "a" runs around the drum, "b" along its axis.
  float a = row ? x : y, b = row ? y : x;
  float c = cos(uTheta), s = sin(uTheta);
  float A = a * c - uR * s;
  float Z = a * s + uR * c - uR;
  float w = (uD - Z) / uD;
  vec2 p = row ? vec2(A, b) : vec2(b, A);
  vec2 ndc0 = vec2(uCenter.x / uSize.x * 2.0 - 1.0, 1.0 - uCenter.y / uSize.y * 2.0);
  vec2 clip = ndc0 * w + vec2(p.x * 2.0 / uSize.x, -p.y * 2.0 / uSize.y);
  float z = clamp(-Z / (2.0 * uR + uS), -1.0, 1.0);
  gl_Position = vec4(clip, z * w, w);
  // Faces turned away are seen from behind: mirror them so the photo still reads upright.
  vec2 uv = vec2(aPos.x + 0.5, aPos.y + 0.5);
  if (uFlip > 0.5) { if (row) uv.x = 1.0 - uv.x; else uv.y = 1.0 - uv.y; }
  vUv = uv;
}`;

const FS = `#version 300 es
precision mediump float;
in vec2 vUv;
uniform sampler2D uTex;
uniform float uLoaded;
uniform vec3 uPlaceholder;
out vec4 outColor;
void main() {
  outColor = uLoaded > 0.5 ? texture(uTex, vUv) : vec4(uPlaceholder, 1.0);
}`;

function createGl(canvas: HTMLCanvasElement, onReady: () => void) {
  const ctx = canvas.getContext("webgl2", { antialias: true, alpha: true, premultipliedAlpha: true });
  if (!ctx) return null;
  const gl: WebGL2RenderingContext = ctx;
  const shader = (type: number, src: string) => {
    const sh = gl.createShader(type)!;
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh) ?? "shader");
    return sh;
  };
  const prog = gl.createProgram()!;
  gl.attachShader(prog, shader(gl.VERTEX_SHADER, VS));
  gl.attachShader(prog, shader(gl.FRAGMENT_SHADER, FS));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error("link");
  gl.useProgram(prog);

  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-0.5, -0.5, 0.5, -0.5, -0.5, 0.5, 0.5, 0.5]), gl.STATIC_DRAW);
  const aPos = gl.getAttribLocation(prog, "aPos");
  gl.enableVertexAttribArray(aPos);
  gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

  const u = Object.fromEntries(
    ["uTheta", "uS", "uR", "uD", "uFlip", "uRow", "uCenter", "uSize", "uTex", "uLoaded", "uPlaceholder"].map((n) => [n, gl.getUniformLocation(prog, n)]),
  ) as Record<string, WebGLUniformLocation | null>;
  gl.uniform1i(u.uTex, 0);
  gl.uniform3fv(u.uPlaceholder, PLACEHOLDER);
  gl.enable(gl.DEPTH_TEST);
  gl.depthFunc(gl.LEQUAL);

  const aniso = gl.getExtension("EXT_texture_filter_anisotropic");
  const textures: (WebGLTexture | null)[] = PHOTOS.map(() => null);
  let size = 0;
  const loaded = PHOTOS.map(() => 0);

  /** Fetches every photo at one width; a smaller one never replaces a larger one already shown. */
  function fetchAll(w: number, done?: () => void) {
    let left = PHOTOS.length;
    const settle = () => --left === 0 && done?.();
    PHOTOS.forEach((p, i) => {
      const img = new Image();
      img.decoding = "async";
      img.onerror = settle;
      img.onload = () => {
        settle();
        if (loaded[i] >= w) return;
        loaded[i] = w;
        const tex = textures[i] ?? gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
        gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, gl.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
        textures[i] = tex;
        onReady();
      };
      img.src = `${p.src}-${w}.webp`;
    });
  }

  /** Light photos first, so the drum fills fast; the sharp ones only where a tile is drawn large. */
  function load(px: number) {
    const want = px > 960 ? 1280 : 640;
    if (want <= size) return;
    const first = size === 0;
    size = want;
    if (want === 1280 && first) fetchAll(640, () => fetchAll(1280));
    else fetchAll(want);
  }

  function draw(angle: number, l: Layout) {
    const W = Math.round(l.w * l.dpr);
    const H = Math.round(l.h * l.dpr);
    if (canvas.width !== W || canvas.height !== H) {
      canvas.width = W;
      canvas.height = H;
    }
    load(l.s * l.dpr);
    gl.viewport(0, 0, W, H);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniform2f(u.uSize, l.w, l.h);
    gl.uniform2f(u.uCenter, l.w / 2, l.h / 2);
    gl.uniform1f(u.uS, l.s);
    gl.uniform1f(u.uR, l.r);
    gl.uniform1f(u.uD, l.d);
    gl.uniform1f(u.uRow, l.row ? 1 : 0);
    for (let i = 0; i < N; i++) {
      const theta = angle - STEP * i;
      gl.uniform1f(u.uTheta, rad(theta));
      gl.uniform1f(u.uFlip, faceAway(theta, l) ? 1 : 0);
      gl.uniform1f(u.uLoaded, textures[i] ? 1 : 0);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, textures[i]);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
  }

  return {
    draw,
    dispose() {
      textures.forEach((t) => t && gl.deleteTexture(t));
      gl.deleteBuffer(buf);
      gl.deleteProgram(prog);
    },
  };
}

/* ───────── The component ───────── */

const RM = "(prefers-reduced-motion: reduce)";
const subscribeRM = (cb: () => void) => {
  const mq = window.matchMedia(RM);
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
};

const MASK = "[mask-image:linear-gradient(90deg,transparent,#000_12%,#000_88%,transparent)] lg:[mask-image:linear-gradient(180deg,transparent,#000_16%,#000_84%,transparent)]";

export function Drum({ className = "" }: { className?: string }) {
  const boxRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const cssRef = useRef<HTMLDivElement>(null);
  const motionRef = useRef<ReturnType<typeof createMotion> | null>(null);
  const [mode, setMode] = useState<"gl" | "css" | null>(null);
  const [cssLayout, setCssLayout] = useState<Layout | null>(null);
  const [playing, setPlaying] = useState(true);
  const reduced = useSyncExternalStore(subscribeRM, () => window.matchMedia(RM).matches, () => false);

  useEffect(() => {
    const box = boxRef.current!;
    const isReduced = window.matchMedia(RM).matches;
    let l = layout(box);
    let renderer: ReturnType<typeof createGl> = null;
    let frame = 0;

    const paint = () => {
      frame = 0;
      if (renderer) renderer.draw(motion.m.angle, l);
      else if (cssRef.current)
        cssRef.current.style.transform = l.row ? `translateZ(${-l.r}px) rotateY(${-motion.m.angle}deg)` : `translateZ(${-l.r}px) rotateX(${motion.m.angle}deg)`;
    };
    const request = () => {
      if (!frame) frame = requestAnimationFrame(paint);
    };
    const motion = createMotion(isReduced, request);
    motionRef.current = motion;
    const { m, wake } = motion;
    const hold = (reason: string, on: boolean) => {
      if (on) m.holds.add(reason);
      else m.holds.delete(reason);
      wake();
    };
    const holdFor = () => {
      m.holdUntil = performance.now() + RESUME_MS;
    };

    try {
      if (!new URLSearchParams(location.search).has("css")) renderer = createGl(canvasRef.current!, request);
    } catch {
      renderer = null;
    }
    setMode(renderer ? "gl" : "css");
    setCssLayout(l);

    const degPerPx = () => STEP / (l.s * (329 / 282));

    // Page scroll turns the drum too.
    let lastY = window.scrollY;
    const onScroll = () => {
      const y = window.scrollY;
      if (!isReduced) {
        m.target += (y - lastY) * degPerPx() * 0.6;
        wake();
      }
      lastY = y;
    };

    // Drag: along the drum. Touch only in the row layout, where vertical swipes still scroll the page.
    let drag: { p: number; t: number; v: number; id: number } | null = null;
    const along = (e: PointerEvent) => (l.row ? e.clientX : e.clientY);
    const onDown = (e: PointerEvent) => {
      if ((e.pointerType === "touch" && !l.row) || e.button !== 0) return;
      if ((e.target as HTMLElement).closest("button")) return;
      if (e.pointerType !== "touch") e.preventDefault();
      box.setPointerCapture(e.pointerId);
      m.dragging = true;
      m.target = m.angle;
      m.vel = 0;
      drag = { p: along(e), t: performance.now(), v: 0, id: e.pointerId };
      box.dataset.dragging = "";
    };
    const onMove = (e: PointerEvent) => {
      if (!drag || e.pointerId !== drag.id) return;
      const now = performance.now();
      const d = -(along(e) - drag.p) * degPerPx();
      const dt = Math.max(1, now - drag.t) / 1000;
      drag.v = 0.7 * (d / dt) + 0.3 * drag.v;
      drag.p = along(e);
      drag.t = now;
      m.angle += d;
      m.target = m.angle;
      request();
    };
    const onUp = (e: PointerEvent) => {
      if (!drag || e.pointerId !== drag.id) return;
      const recent = performance.now() - drag.t < 90 && e.type === "pointerup";
      m.dragging = false;
      m.vel = recent && !isReduced ? drag.v : 0;
      m.target = m.angle + (recent && !isReduced ? (drag.v * 2) / OMEGA : 0);
      drag = null;
      delete box.dataset.dragging;
      holdFor();
      wake();
    };
    const onKey = (e: KeyboardEvent) => {
      const by = { ArrowDown: 1, ArrowRight: 1, PageDown: 1, ArrowUp: -1, ArrowLeft: -1, PageUp: -1 }[e.key];
      if (!by) return;
      e.preventDefault();
      m.target += by * STEP;
      holdFor();
      wake();
    };
    // Autoplay holds while a mouse rests on the drum, while it has keyboard focus, and off screen.
    const onEnter = (e: PointerEvent) => e.pointerType === "mouse" && hold("hover", true);
    const onLeave = (e: PointerEvent) => e.pointerType === "mouse" && hold("hover", false);
    const onFocus = () => hold("focus", box.matches(":focus-visible"));
    const onBlur = () => hold("focus", false);
    const io = new IntersectionObserver(([entry]) => hold("hidden", !entry.isIntersecting));
    const ro = new ResizeObserver(() => {
      l = layout(box);
      setCssLayout(l);
      request();
    });

    window.addEventListener("scroll", onScroll, { passive: true });
    box.addEventListener("pointerdown", onDown);
    box.addEventListener("pointermove", onMove);
    box.addEventListener("pointerup", onUp);
    box.addEventListener("pointercancel", onUp);
    box.addEventListener("pointerenter", onEnter);
    box.addEventListener("pointerleave", onLeave);
    box.addEventListener("keydown", onKey);
    box.addEventListener("focus", onFocus);
    box.addEventListener("blur", onBlur);
    io.observe(box);
    ro.observe(box);
    request();
    wake();

    return () => {
      motion.stop();
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
      box.removeEventListener("pointerdown", onDown);
      box.removeEventListener("pointermove", onMove);
      box.removeEventListener("pointerup", onUp);
      box.removeEventListener("pointercancel", onUp);
      box.removeEventListener("pointerenter", onEnter);
      box.removeEventListener("pointerleave", onLeave);
      box.removeEventListener("keydown", onKey);
      box.removeEventListener("focus", onFocus);
      box.removeEventListener("blur", onBlur);
      io.disconnect();
      ro.disconnect();
      renderer?.dispose();
    };
  }, []);

  const toggle = () => {
    const motion = motionRef.current;
    if (!motion) return;
    motion.m.auto = !playing;
    motion.wake();
    setPlaying(!playing);
  };

  const l = cssLayout;
  return (
    <div className={`relative ${className}`}>
      <div
        ref={boxRef}
        tabIndex={0}
        role="group"
        aria-roledescription="carrousel"
        aria-label="Photos des précédentes soirées. Flèches pour faire tourner."
        className={`absolute inset-0 cursor-grab touch-pan-y select-none outline-none focus-visible:ring-1 focus-visible:ring-champagne/60 data-[dragging]:cursor-grabbing ${MASK}`}
      >
        <canvas ref={canvasRef} aria-hidden className={`absolute inset-0 size-full ${mode === "gl" ? "" : "hidden"}`} />

        {mode === "css" && l && (
          <div aria-hidden className="absolute inset-0 overflow-hidden" style={{ perspective: `${l.d}px`, perspectiveOrigin: "50% 50%" }}>
            <div ref={cssRef} className="absolute left-1/2 top-1/2" style={{ transformStyle: "preserve-3d" }}>
              {PHOTOS.map((p, i) => (
                <div
                  key={p.src}
                  className="absolute"
                  style={{
                    transformStyle: "preserve-3d",
                    transform: l.row ? `rotateY(${STEP * i}deg) translateZ(${l.r}px)` : `rotateX(${-STEP * i}deg) translateZ(${l.r}px)`,
                  }}
                >
                  {[0, 180].map((turn) => (
                    <div
                      key={turn}
                      className="absolute bg-ink-2 bg-cover bg-center"
                      style={{
                        width: l.s,
                        height: l.s,
                        left: -l.s / 2,
                        top: -l.s / 2,
                        backfaceVisibility: "hidden",
                        backgroundImage: `url(${p.src}-640.webp)`,
                        transform: turn ? (l.row ? "rotateY(180deg)" : "rotateX(180deg)") : undefined,
                      }}
                    />
                  ))}
                </div>
              ))}
            </div>
          </div>
        )}

        <ul className="sr-only">
          {PHOTOS.map((p) => (
            <li key={p.src}>{p.alt}</li>
          ))}
        </ul>
      </div>

      {!reduced && (
        <button
          type="button"
          onClick={toggle}
          aria-pressed={!playing}
          aria-label={playing ? "Mettre en pause le défilement des photos" : "Relancer le défilement des photos"}
          className="absolute bottom-0 right-0 z-10 grid size-10 max-lg:right-[clamp(1.25rem,4vw,3.5rem)] place-items-center rounded-full border border-line bg-ink/60 text-sand backdrop-blur-sm transition-colors hover:border-champagne hover:text-champagne"
        >
          <Icon name={playing ? "pause" : "play"} size={14} />
        </button>
      )}
    </div>
  );
}
