"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "../Icon";

/** Time each look stays in front while the line walks on its own; a touch holds it this long more. */
const AUTO_MS = 3800;
const HOLD_MS = 6000;

type Colour = "noir" | "champagne" | "terracotta";
/** `size`: the person's height against an adult's, so children stand smaller in the line. */
export type Look = { src: string; w: number; h: number; size?: number; alt: string; name: string; note: string; colours: Colour[] };

const SWATCH: Record<Colour, string> = { noir: "#0a0908", champagne: "#e6d2a8", terracotta: "#c9663f" };
const LABEL: Record<Colour, string> = { noir: "Noir", champagne: "Champagne", terracotta: "Terracotta" };

// Depth stops, as fractions of the stage, from d = -1 (leaving at the front) to d = 5 (arriving out of the haze).
const KX = [1.2, 0.744, 0.496, 0.346, 0.235, 0.15, 0.085];
const KF = [1.14, 0.93, 0.817, 0.744, 0.691, 0.656, 0.63];
const KH = [1.18, 0.832, 0.574, 0.436, 0.334, 0.258, 0.19];
const KB = [0, 0, 1.5, 4, 8, 12, 17];
const KO = [1, 1, 1, 1, 0.86, 0.5, 0];

const wrap = (x: number, n: number) => ((x % n) + n) % n;
const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
const pad = (n: number) => String(n).padStart(2, "0");

/**
 * The dress code as a line of guests standing into the distance. Dragging, the arrows or a click
 * walks the line forward; the colour cards on the side and the look number follow the same position.
 */
export function Runway({ looks }: { looks: Look[] }) {
  const stageRef = useRef<HTMLDivElement>(null);
  const railRef = useRef<HTMLDivElement>(null);
  const ringRef = useRef<HTMLDivElement>(null);
  const rollRef = useRef<HTMLSpanElement>(null);
  const liveRef = useRef<HTMLParagraphElement>(null);
  const api = useRef<{ go: (step: number) => void }>(null);
  const [playing, setPlaying] = useState(true);
  const playingRef = useRef(true);
  useEffect(() => {
    playingRef.current = playing;
  }, [playing]);
  const N = looks.length;

  useEffect(() => {
    const stage = stageRef.current!;
    const rail = railRef.current!;
    const ring = ringRef.current!;
    const roll = rollRef.current!;
    const live = liveRef.current!;
    const people = [...stage.querySelectorAll<HTMLElement>(".rw-m")].map((e, i) => ({ e, r: looks[i].w / looks[i].h, k: looks[i].size ?? 1, f: "", o: "" }));
    const cards = [...rail.querySelectorAll<HTMLElement>(".rw-card")];
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;

    let W = 0, H = 0, base = 0, card = 0, side = false, dirty = true;
    let p = 0, target = 0, last = 0, raf = 0, shown = -1, visible = false;
    let mx = 0, my = 0, cx = 0, cy = 0, down = false, sx = 0, st = 0, moved = 0;

    const size = () => {
      W = stage.clientWidth;
      H = stage.clientHeight;
      base = H * 1.2;
      side = innerWidth <= 820;
      for (const m of people) {
        m.e.style.width = `${base * m.r}px`;
        m.e.style.height = `${base}px`;
      }
      card = side ? cards[0].offsetWidth + 12 : rail.clientHeight / 3;
      if (!side) for (const c of cards) c.style.height = `${card}px`;
      dirty = true;
      wake();
    };

    const paint = () => {
      people.forEach((m, i) => {
        let d = wrap(i - p, N);
        if (d > N - 1) d -= N;
        const k = clamp(d + 1, 0, 6), a = Math.floor(k), b = Math.min(6, a + 1), t = k - a;
        const mix = (A: number[]) => A[a] + (A[b] - A[a]) * t;
        const h = mix(KH) * H * m.k, s = h / base, w = h * m.r, x = mix(KX) * W - w / 2, y = mix(KF) * H - h;
        m.e.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0) scale(${s.toFixed(4)})`;
        const f = mix(KB) / s, fs = f < 0.2 ? "none" : `blur(${f.toFixed(1)}px)`, o = mix(KO).toFixed(3);
        if (fs !== m.f) m.e.style.filter = m.f = fs;
        if (o !== m.o) m.e.style.opacity = m.o = o;
        m.e.style.zIndex = String(100 - Math.round(d * 10));
      });
      const all = card * N;
      cards.forEach((c, i) => {
        let y = wrap(i * card - p * card, all);
        if (y > all - card) y -= all;
        c.style.transform = side ? `translate3d(${y.toFixed(1)}px,0,0)` : `translate3d(0,${y.toFixed(1)}px,0)`;
      });
      const lineH = (roll.firstElementChild as HTMLElement).offsetHeight;
      roll.style.transform = `translate3d(0,${(-wrap(p, N) * lineH).toFixed(1)}px,0)`;
      const now = wrap(Math.round(p), N);
      if (now !== shown) {
        shown = now;
        cards.forEach((c, i) => c.toggleAttribute("data-on", i === now));
        if (!auto) live.textContent = `Tenue ${now + 1} sur ${N} : ${looks[now].name}. ${looks[now].note}`;
      }
    };

    const frame = (time: number) => {
      raf = 0;
      const dt = Math.min(50, time - last) || 16;
      last = time;
      const was = p;
      if (calm) p = target;
      else p += (target - p) * (1 - Math.exp(-dt * 0.0072));
      if (Math.abs(target - p) < 0.0004) p = target;
      if (p !== was || dirty) {
        dirty = false;
        paint();
      }
      cx += (mx - cx) * 0.32;
      cy += (my - cy) * 0.32;
      ring.style.transform = `translate3d(${cx.toFixed(1)}px,${cy.toFixed(1)}px,0)`;
      const ringMoving = Math.abs(mx - cx) + Math.abs(my - cy) > 0.3;
      if (visible && (p !== target || ringMoving || down)) wake();
    };
    function wake() {
      if (!raf && visible) {
        last = performance.now();
        raf = requestAnimationFrame(frame);
      }
    }

    // Autoplay: one step at a time, held while the visitor points at, holds or focuses the line.
    let touched = 0, hover = false, focused = false, auto = false;
    const touch = () => {
      touched = Date.now();
      auto = false;
    };
    const go = (step: number, byUser = true) => {
      if (byUser) touch();
      target = Math.round(target) + step;
      wake();
    };
    api.current = { go };
    const tick = window.setInterval(() => {
      if (calm || !playingRef.current || !visible || down || hover || focused || document.hidden) return;
      if (Date.now() - touched < HOLD_MS) return;
      auto = true;
      go(1, false);
    }, AUTO_MS);
    const onFocusIn = () => (focused = true);
    const onFocusOut = (e: FocusEvent) => !stage.contains(e.relatedTarget as Node) && (focused = false);

    const pull = () => Math.max(150, W * 0.2);
    const onEnter = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      hover = true;
      ring.classList.add("show");
    };
    const onLeave = () => {
      hover = false;
      touched = Date.now();
      ring.classList.remove("show");
    };
    const onMove = (e: PointerEvent) => {
      const r = stage.getBoundingClientRect();
      mx = e.clientX - r.left;
      my = e.clientY - r.top;
      if (down) {
        const dx = e.clientX - sx;
        moved = Math.max(moved, Math.abs(dx));
        target = st + dx / pull();
      }
      wake();
    };
    const onDown = (e: PointerEvent) => {
      if ((e.target as HTMLElement).closest("a,button")) return;
      down = true;
      touch();
      sx = e.clientX;
      st = target;
      moved = 0;
      stage.setPointerCapture(e.pointerId);
      ring.classList.add("drag");
    };
    const onUp = (e: PointerEvent) => {
      if (!down) return;
      down = false;
      ring.classList.remove("drag");
      if (moved < 6) {
        const hit = document.elementsFromPoint(e.clientX, e.clientY).find((x) => x.classList.contains("rw-m")) as HTMLElement | undefined;
        if (hit) {
          const d = Math.round(wrap(Number(hit.dataset.i) - target, N));
          if (d > 0 && d < N) target = Math.round(target) + d;
        }
      } else target = Math.round(target);
      wake();
    };
    // Sideways trackpad swipes only: the page keeps its own vertical scroll.
    let wheelT = 0;
    const onWheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
      e.preventDefault();
      target += clamp(e.deltaX, -120, 120) / 420;
      clearTimeout(wheelT);
      wheelT = window.setTimeout(() => {
        target = Math.round(target);
        wake();
      }, 150);
      wake();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") {
        e.preventDefault();
        go(1);
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        go(-1);
      }
    };

    stage.addEventListener("pointerenter", onEnter);
    stage.addEventListener("pointerleave", onLeave);
    stage.addEventListener("pointermove", onMove);
    stage.addEventListener("pointerdown", onDown);
    stage.addEventListener("pointerup", onUp);
    stage.addEventListener("pointercancel", onUp);
    stage.addEventListener("wheel", onWheel, { passive: false });
    stage.addEventListener("keydown", onKey);
    stage.addEventListener("focusin", onFocusIn);
    stage.addEventListener("focusout", onFocusOut);
    const ro = new ResizeObserver(size);
    ro.observe(stage);
    const io = new IntersectionObserver(([en]) => {
      visible = en.isIntersecting;
      if (visible) {
        dirty = true;
        wake();
      }
    });
    io.observe(stage);
    size();

    return () => {
      cancelAnimationFrame(raf);
      clearInterval(tick);
      stage.removeEventListener("focusin", onFocusIn);
      stage.removeEventListener("focusout", onFocusOut);
      clearTimeout(wheelT);
      ro.disconnect();
      io.disconnect();
      stage.removeEventListener("pointerenter", onEnter);
      stage.removeEventListener("pointerleave", onLeave);
      stage.removeEventListener("pointermove", onMove);
      stage.removeEventListener("pointerdown", onDown);
      stage.removeEventListener("pointerup", onUp);
      stage.removeEventListener("pointercancel", onUp);
      stage.removeEventListener("wheel", onWheel);
      stage.removeEventListener("keydown", onKey);
    };
  }, [looks, N]);

  return (
    <div className="rw">
      <div
        ref={stageRef}
        className="rw-stage"
        tabIndex={0}
        role="group"
        aria-roledescription="défilé"
        aria-label="Exemples de tenues. Faites glisser, cliquez sur une personne ou utilisez les flèches."
      >
        {looks.map((l, i) => (
          <div key={l.src} className="rw-m" data-i={i}>
            {/* eslint-disable-next-line @next/next/no-img-element -- small WebP files already cut to size; only transforms change */}
            <img src={l.src} alt={l.alt} width={l.w} height={l.h} draggable={false} decoding="async" />
          </div>
        ))}
        <div className="rw-tag">
          <p className="caps text-muted">Tenue</p>
          <div className="flex items-end gap-5">
            <span className="rw-win display num text-champagne" aria-hidden>
              <span ref={rollRef} className="rw-roll">
                {[...looks, looks[0]].map((_, i) => (
                  <b key={i}>{pad((i % N) + 1)}</b>
                ))}
              </span>
            </span>
            <span className="mb-2 flex gap-2">
              <button type="button" className="rw-step" aria-label="Tenue précédente" onClick={() => api.current?.go(-1)}>
                ←
              </button>
              <button type="button" className="rw-step" aria-label="Tenue suivante" onClick={() => api.current?.go(1)}>
                →
              </button>
              <button
                type="button"
                className="rw-step rw-play"
                aria-pressed={!playing}
                aria-label={playing ? "Arrêter le défilement automatique" : "Relancer le défilement automatique"}
                onClick={() => setPlaying((v) => !v)}
              >
                <Icon name={playing ? "pause" : "play"} size={14} />
              </button>
            </span>
          </div>
        </div>
        <div ref={ringRef} className="rw-ring" aria-hidden />
        <p ref={liveRef} className="sr-only" aria-live="polite" />
      </div>
      <div ref={railRef} className="rw-rail" aria-hidden>
        {looks.map((l, i) => (
          <article key={l.src} className={`rw-card ${i % 2 ? "rw-alt" : ""}`}>
            <div className="flex gap-2">
              {l.colours.map((c) => (
                <span key={c} className="rw-swatch" style={{ background: SWATCH[c] }} title={LABEL[c]} />
              ))}
            </div>
            <div className="grid gap-2">
              <p className="caps text-[0.62rem] text-muted">{l.colours.map((c) => LABEL[c]).join(" · ")}</p>
              <h3 className="display text-2xl leading-tight text-cream">{l.name}</h3>
              <p className="text-sm text-sand">{l.note}</p>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
