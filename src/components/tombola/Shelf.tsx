"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import type { Prize, PrizeKind } from "@/lib/types";
import { Icon } from "@/components/Icon";
import { COVER_H, COVER_W, CoverArt, CoverSvg, SpineArt, kindLabel, lotNumber } from "./covers";

/*
 * The prizes as an endless shelf of boxes standing spine out. The current one is pulled out and turned
 * in 3D so its cover faces the visitor. Click a spine, the arrows, a tab, drag or use the arrow keys to
 * move along; open the cover to read the prize on a sheet that grows out of it.
 *
 * One requestAnimationFrame loop drives the shelf and sleeps once everything has settled.
 * Reveals are slides, clips and scales, never opacity fades.
 */

const EASE = "cubic-bezier(.2,.8,.2,1)";
const SHEET_EASE = "cubic-bezier(.76,0,.18,1)";
const TILT_Z = -4.5;
const KINDS: { kind: PrizeKind; label: string }[] = [
  { kind: "lot", label: "Lots" },
  { kind: "prestation", label: "Prestations" },
];

// Ink blots that reveal the poster on the detail sheet: centre and delay in ms.
const BLOTS: [number, number, number][] = [
  [150, 330, 0],
  [340, 600, 120],
  [250, 120, 220],
  [90, 760, 300],
  [400, 250, 360],
  [260, 860, 420],
  [230, 470, 180],
];

const noop = () => () => {};
const smooth = (x: number) => x * x * (3 - 2 * x);
const mod = (a: number, n: number) => ((a % n) + n) % n;
const B = (r: number) => (Math.abs(r) < 1 ? (r + Math.sin(Math.PI * r) / Math.PI) / 2 : Math.sign(r) * 0.5);

type Props = { lots: Prize[]; priceLabel: string; drawLabel: string; ticketsOpen: boolean };

export function Shelf({ lots: fresh, priceLabel, drawLabel, ticketsOpen }: Props) {
  // A refresh of the page (after a reservation, say) sends an equal list as a new array:
  // keep the first one, so the shelf does not reset unless the prizes really changed.
  const key = fresh.map((l) => `${l.id}\u0000${l.kind}\u0000${l.title}\u0000${l.description}`).join("\u0001");
  const [kept, setKept] = useState({ key, lots: fresh });
  if (kept.key !== key) setKept({ key, lots: fresh });
  const lots = kept.key === key ? kept.lots : fresh;
  const N = lots.length;
  const copies = Math.max(3, Math.ceil(36 / Math.max(1, N)));
  const total = N * copies;

  const viewRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const probeRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLDivElement>(null);
  const subRef = useRef<HTMLDivElement>(null);
  const posRef = useRef<HTMLDivElement>(null);
  const ringRef = useRef<HTMLButtonElement>(null);
  const discRef = useRef<HTMLDivElement>(null);
  const tabsRef = useRef<HTMLDivElement>(null);
  const barRef = useRef<HTMLSpanElement>(null);
  const sheetRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const blotRefs = useRef<(SVGCircleElement | null)[]>([]);
  const api = useRef<{ move: (by: number) => void; jump: (kind: PrizeKind) => void; open: () => void; close: (then?: () => void) => void } | null>(null);

  const [detail, setDetail] = useState<number | null>(null);
  // The sheet is portalled to <body>, which only exists in the browser.
  const mounted = useSyncExternalStore(noop, () => true, () => false);

  // The boxes never change once rendered: the loop moves them by writing styles directly.
  const tapes = useMemo(
    () =>
      Array.from({ length: total }, (_, v) => {
        const i = v % N;
        return (
          <div key={v} data-v={v} className="tape">
            <div className="tape-face tape-spine">
              <SpineArt prize={lots[i]} index={i} />
            </div>
            <div className="tape-face tape-cover">
              <CoverSvg prize={lots[i]} index={i} />
            </div>
          </div>
        );
      }),
    [lots, N, total],
  );

  useEffect(() => {
    const view = viewRef.current;
    const stage = stageRef.current;
    if (!view || !stage || N === 0) return;
    const els = [...stage.querySelectorAll<HTMLElement>(".tape")];
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const fine = matchMedia("(pointer: fine)").matches;

    // Geometry, from the resolved tape height.
    let H = 0, ws = 0, d = 0, gap = 0, W = 0;
    const measure = () => {
      H = probeRef.current?.getBoundingClientRect().height ?? 300;
      ws = (H * 142) / 840;
      d = (H * 474) / 900;
      gap = H * 0.03;
      W = view.clientWidth;
      stage.style.setProperty("--ws", `${ws}px`);
      stage.style.setProperty("--d", `${d}px`);
      wake();
    };

    const st = {
      s: N * Math.floor(copies / 2),
      T: N * Math.floor(copies / 2),
      dragging: false,
      dragged: false,
      x0: 0,
      T0: 0,
      hover: -1,
      lift: new Float32Array(total),
      mx: -1,
      my: -1,
      inside: false,
      cx: 0,
      cy: 0,
      tiltX: 0,
      tiltY: 0,
      onCover: false,
      open: false,
      active: -1,
      dir: 1,
      raf: 0,
      last: 0,
      wheelTimer: 0,
    };

    /* Caption: each new line slides in through its mask while the old one slides out. */
    const swap = (box: HTMLElement | null, text: string, dir: number, animate: boolean) => {
      if (!box) return;
      const span = document.createElement("span");
      span.className = "cap-line";
      span.textContent = text;
      box.appendChild(span);
      const old = [...box.children].filter((c) => c !== span && !c.classList.contains("leaving")) as HTMLElement[];
      if (!animate || reduced) {
        old.forEach((o) => o.remove());
        box.querySelectorAll(".leaving").forEach((o) => o.remove());
        return;
      }
      span.animate([{ transform: `translateY(${dir * 105}%)` }, { transform: "translateY(0)" }], { duration: 650, easing: EASE, fill: "both" });
      for (const o of old) {
        o.classList.add("leaving");
        const from = getComputedStyle(o).transform;
        const a = o.animate([{ transform: from === "none" ? "translateY(0)" : from }, { transform: `translateY(${-dir * 105}%)` }], { duration: 650, easing: EASE, fill: "both" });
        a.onfinish = () => o.remove();
      }
    };

    /* Tabs: the terracotta block slides to the kind of the current prize. */
    const setTab = (kind: PrizeKind) => {
      const tabs = tabsRef.current;
      const bar = barRef.current;
      if (!tabs || !bar) return;
      tabs.querySelectorAll<HTMLButtonElement>("button").forEach((b) => {
        const on = b.dataset.kind === kind;
        b.classList.toggle("is-on", on);
        b.setAttribute("aria-pressed", String(on));
        if (on) {
          bar.style.width = `${b.offsetWidth}px`;
          bar.style.transform = `translateX(${b.offsetLeft}px)`;
        }
      });
    };

    const setActive = (i: number, dir: number, animate: boolean) => {
      st.active = i;
      const p = lots[i];
      swap(titleRef.current, p.title, dir, animate);
      swap(subRef.current, `${kindLabel(p)} · N° ${lotNumber(i)}`, dir, animate);
      swap(posRef.current, `${lotNumber(i)} / ${lotNumber(N - 1)}`, dir, animate);
      setTab(p.kind);
    };

    const frame = (now: number) => {
      const dt = Math.min(0.05, st.last ? (now - st.last) / 1000 : 0.016);
      st.last = now;
      let busy = false;

      const k = reduced ? 60 : st.dragging ? 18 : 5.2;
      st.s += (st.T - st.s) * (1 - Math.exp(-k * dt));
      if (Math.abs(st.T - st.s) < 1e-4) st.s = st.T;
      else busy = true;
      // Keep the numbers small: shift both by whole loops of the list.
      const loop = N * copies;
      if (Math.abs(st.s) > loop * 4) {
        const shift = Math.round(st.s / N) * N;
        st.s -= shift;
        st.T -= shift;
      }

      const settled = Math.abs(st.T - st.s) < 0.3;
      const shelfCy = view.clientHeight / 2;
      st.onCover =
        fine && st.inside && !st.open && settled && Math.abs(st.mx - W / 2) < 0.55 * d && Math.abs(st.my - shelfCy) < 0.55 * H;
      const tyT = st.onCover ? ((st.mx - W / 2) / (0.55 * d)) * 9 : st.inside ? ((st.mx - W / 2) / W) * 5 : 0;
      const txT = st.onCover ? (-(st.my - shelfCy) / (H / 2)) * 6 : 0;
      const tk = 1 - Math.exp(-7 * dt);
      st.tiltY += (tyT - st.tiltY) * tk;
      st.tiltX += (txT - st.tiltX) * tk;
      if (Math.abs(tyT - st.tiltY) > 0.01 || Math.abs(txT - st.tiltX) > 0.01) busy = true;

      const lk = reduced ? 1 : 1 - Math.exp(-12 * dt);
      for (let v = 0; v < total; v++) {
        const r = mod(v - st.s + total / 2, total) - total / 2;
        const target = v === st.hover && Math.abs(r) > 0.5 ? 1 : 0;
        const l = st.lift[v];
        if (Math.abs(target - l) > 0.001) {
          st.lift[v] = l + (target - l) * lk;
          busy = true;
        } else st.lift[v] = target;

        const x = r * (ws + gap) + (d - ws + 1.6 * gap) * B(r);
        const el = els[v];
        if (Math.abs(x) > W / 2 + 1.5 * d) {
          if (el.style.visibility !== "hidden") el.style.visibility = "hidden";
          continue;
        }
        if (el.style.visibility) el.style.visibility = "";
        const o = smooth(Math.max(0, 1 - Math.abs(r)));
        const y = -o * 0.025 * H - st.lift[v] * 0.045 * H;
        const z = o * 0.2 * H;
        el.style.transform = `translate3d(${x}px,${y}px,${z}px) rotateZ(${TILT_Z * o}deg) rotateX(${st.tiltX * o}deg) rotateY(${-90 * o + st.tiltY * o}deg)`;
        el.style.zIndex = String(Math.round(100 - Math.abs(r) * 4));
        el.style.setProperty("--o", o.toFixed(3));
      }

      const i = mod(Math.round(st.s), N);
      if (i !== st.active) {
        const dir = Math.sign(st.T - st.s) || st.dir;
        st.dir = dir;
        setActive(i, dir, true);
      }

      // The "see the prize" ring pops in at the cover's lower-left corner once the shelf settles.
      const ring = ringRef.current;
      if (ring) {
        const sc = st.open ? 0 : smooth(Math.max(0, 1 - Math.abs(st.T - st.s) * 3));
        ring.style.left = `${W / 2 - 0.5 * d - 6}px`;
        ring.style.top = `${shelfCy + 0.36 * H}px`;
        ring.style.transform = `translate(-50%,-50%) scale(${sc})`;
        ring.tabIndex = sc > 0.5 ? 0 : -1;
      }

      // The disc that follows the mouse over the cover.
      const disc = discRef.current;
      if (disc && fine) {
        const ck = 1 - Math.exp(-16 * dt);
        st.cx += (st.mx - st.cx) * ck;
        st.cy += (st.my - st.cy) * ck;
        if (Math.abs(st.mx - st.cx) > 0.3 || Math.abs(st.my - st.cy) > 0.3) busy = true;
        disc.style.transform = `translate3d(${st.cx}px,${st.cy}px,0)`;
        disc.classList.toggle("is-on", st.onCover);
        view.classList.toggle("on-cover", st.onCover);
      }

      if (busy) st.raf = requestAnimationFrame(frame);
      else {
        st.raf = 0;
        st.last = 0;
      }
    };

    function wake() {
      if (!st.raf) st.raf = requestAnimationFrame(frame);
    }

    const move = (by: number) => {
      st.T = Math.round(st.T) + by;
      wake();
    };
    const jump = (kind: PrizeKind) => {
      const j = lots.findIndex((p) => p.kind === kind);
      if (j < 0) return;
      const a = Math.round(st.T);
      let delta = mod(j - a, N);
      if (delta > N / 2) delta -= N;
      st.T = a + delta;
      wake();
    };

    /* Opening a prize: a sheet grows out of the cover, straightening as it fills the screen. */
    const coverRect = () => {
      let best = els[0];
      let bestR = Infinity;
      for (let v = 0; v < total; v++) {
        const r = Math.abs(mod(v - st.s + total / 2, total) - total / 2);
        if (r < bestR) {
          bestR = r;
          best = els[v];
        }
      }
      return best.querySelector(".tape-cover")!.getBoundingClientRect();
    };
    const clipFrom = (r: DOMRect) =>
      `inset(${r.top}px ${innerWidth - r.right}px ${innerHeight - r.bottom}px ${r.left}px round 3px)`;

    const open = () => {
      if (st.open) return;
      st.T = Math.round(st.T);
      st.s = st.T;
      st.open = true;
      const idx = mod(Math.round(st.s), N);
      const rect = coverRect();
      setDetail(idx);
      // Wait for the sheet's content to render, then animate.
      requestAnimationFrame(() => requestAnimationFrame(() => {
        const sheet = sheetRef.current;
        if (!sheet) return;
        document.documentElement.style.overflow = "hidden";
        sheet.style.visibility = "visible";
        sheet.style.transformOrigin = `${rect.left + rect.width / 2}px ${rect.top + rect.height / 2}px`;
        const t = reduced ? 1 : 1050;
        sheet.animate(
          [
            { clipPath: clipFrom(rect), transform: `rotate(${TILT_Z}deg)` },
            { clipPath: "inset(0px 0px 0px 0px round 0px)", transform: "rotate(0deg)" },
          ],
          { duration: t, easing: SHEET_EASE, fill: "both" },
        );
        sheet.querySelectorAll<HTMLElement>(".rise > *").forEach((el, n) =>
          el.animate([{ transform: "translateY(110%)" }, { transform: "translateY(0)" }], {
            duration: reduced ? 1 : 900,
            delay: reduced ? 0 : 620 + n * 75,
            easing: EASE,
            fill: "both",
          }),
        );
        // The poster bleeds in like ink spreading on paper.
        const start = performance.now() + (reduced ? -5000 : 520);
        const ink = (now: number) => {
          blotRefs.current.forEach((c, n) => {
            if (!c) return;
            const p = Math.min(1, Math.max(0, (now - start - BLOTS[n][2]) / 1250));
            c.setAttribute("r", String(720 * (1 - Math.pow(1 - p, 3))));
          });
          if (now - start < 2400) requestAnimationFrame(ink);
        };
        requestAnimationFrame(ink);
        closeRef.current?.focus({ preventScroll: true });
      }));
      wake();
    };

    const close = (then?: () => void) => {
      const sheet = sheetRef.current;
      if (!st.open || !sheet) return;
      const rect = coverRect();
      const done = () => {
        sheet.getAnimations({ subtree: true }).forEach((a) => a.cancel());
        sheet.style.visibility = "hidden";
        document.documentElement.style.overflow = "";
        st.open = false;
        setDetail(null);
        wake();
        if (then) then();
        else view.focus({ preventScroll: true });
      };
      if (reduced) return done();
      sheet.getAnimations().forEach((a) => a.cancel());
      const a = sheet.animate(
        [
          { clipPath: "inset(0px 0px 0px 0px round 0px)", transform: "rotate(0deg)" },
          { clipPath: clipFrom(rect), transform: `rotate(${TILT_Z}deg)` },
        ],
        { duration: 850, easing: SHEET_EASE, fill: "both" },
      );
      a.onfinish = done;
    };

    api.current = { move, jump, open, close };

    /* Inputs */
    const pos = (e: PointerEvent | MouseEvent) => {
      const r = view.getBoundingClientRect();
      st.mx = e.clientX - r.left;
      st.my = e.clientY - r.top;
    };
    const onMove = (e: PointerEvent) => {
      pos(e);
      if (st.dragging || st.x0) {
        const dx = e.clientX - st.x0;
        if (!st.dragging && Math.abs(dx) > 5) {
          st.dragging = true;
          st.dragged = true;
        }
        if (st.dragging) st.T = st.T0 - dx / (ws + gap);
      }
      wake();
    };
    const onDown = (e: PointerEvent) => {
      if ((e.target as HTMLElement).closest("button")) return;
      st.x0 = e.clientX;
      st.T0 = st.T;
      st.dragged = false;
      window.addEventListener("pointermove", onMove);
      window.addEventListener("pointerup", onUp, { once: true });
      window.addEventListener("pointercancel", onUp, { once: true });
    };
    const onUp = () => {
      window.removeEventListener("pointermove", onMove);
      st.x0 = 0;
      if (st.dragging) {
        st.dragging = false;
        st.T = Math.round(st.T);
      }
      wake();
    };
    const onClick = (e: MouseEvent) => {
      if (st.dragged) {
        st.dragged = false;
        return;
      }
      if ((e.target as HTMLElement).closest("button")) return;
      // The turned cover is found by position: browsers hit-test faces turned in 3D unreliably.
      pos(e);
      if (Math.abs(st.mx - W / 2) < 0.5 * d && Math.abs(st.my - view.clientHeight / 2) < 0.5 * H) return open();
      const tape = (e.target as HTMLElement).closest<HTMLElement>("[data-v]");
      if (!tape) return;
      const v = Number(tape.dataset.v);
      const r = mod(v - st.s + total / 2, total) - total / 2;
      if (Math.abs(r) < 0.5) open();
      else {
        st.T = Math.round(st.T + r);
        wake();
      }
    };
    const onOver = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      const tape = (e.target as HTMLElement).closest<HTMLElement>("[data-v]");
      st.hover = tape ? Number(tape.dataset.v) : -1;
      wake();
    };
    const onEnter = (e: PointerEvent) => {
      st.inside = true;
      pos(e);
      st.cx = st.mx;
      st.cy = st.my;
      wake();
    };
    const onLeave = () => {
      st.inside = false;
      st.hover = -1;
      wake();
    };
    // Sideways wheel or trackpad swipes move the shelf; vertical scrolling stays with the page.
    const onWheel = (e: WheelEvent) => {
      if (st.open || Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
      e.preventDefault();
      st.T += (e.deltaX / (ws + gap)) * 0.5;
      clearTimeout(st.wheelTimer);
      st.wheelTimer = window.setTimeout(() => {
        st.T = Math.round(st.T);
        wake();
      }, 160);
      wake();
    };
    const onKey = (e: KeyboardEvent) => {
      if (st.open) return;
      if (e.key === "ArrowLeft") move(-1);
      else if (e.key === "ArrowRight") move(1);
      else if (e.key === "Enter" && e.target === view) open();
      else return;
      e.preventDefault();
    };
    // Escape closes the sheet; Tab stays inside it while it is open.
    const onEsc = (e: KeyboardEvent) => {
      if (!st.open) return;
      if (e.key === "Escape") close();
      if (e.key !== "Tab" || !sheetRef.current) return;
      const f = [...sheetRef.current.querySelectorAll<HTMLElement>("button, a[href]")];
      if (!f.length) return;
      const i = f.indexOf(document.activeElement as HTMLElement);
      const next = e.shiftKey ? (i <= 0 ? f.length - 1 : i - 1) : i === f.length - 1 ? 0 : i + 1;
      f[next].focus();
      e.preventDefault();
    };

    view.addEventListener("pointerdown", onDown);
    view.addEventListener("pointermove", onMove);
    view.addEventListener("pointerenter", onEnter);
    view.addEventListener("pointerleave", onLeave);
    view.addEventListener("pointerover", onOver);
    view.addEventListener("click", onClick);
    view.addEventListener("wheel", onWheel, { passive: false });
    view.addEventListener("keydown", onKey);
    window.addEventListener("keydown", onEsc);
    const ro = new ResizeObserver(measure);
    ro.observe(view);
    measure();
    setActive(mod(Math.round(st.s), N), 1, false);
    // The tab bar needs the fonts to measure its tabs.
    document.fonts?.ready.then(() => setTab(lots[st.active].kind));

    return () => {
      cancelAnimationFrame(st.raf);
      clearTimeout(st.wheelTimer);
      ro.disconnect();
      view.removeEventListener("pointerdown", onDown);
      view.removeEventListener("pointermove", onMove);
      view.removeEventListener("pointerenter", onEnter);
      view.removeEventListener("pointerleave", onLeave);
      view.removeEventListener("pointerover", onOver);
      view.removeEventListener("click", onClick);
      view.removeEventListener("wheel", onWheel);
      view.removeEventListener("keydown", onKey);
      window.removeEventListener("keydown", onEsc);
      window.removeEventListener("pointermove", onMove);
      document.documentElement.style.overflow = "";
    };
  }, [N, copies, total, lots]);

  if (N === 0) return null;
  const kinds = KINDS.filter((k) => lots.some((p) => p.kind === k.kind));
  const p = detail === null ? null : lots[detail];

  return (
    <section aria-label="Les lots de la tombola" className="shelf">
      {/* The whole list for screen readers and search engines; the shelf itself is decorative. */}
      <ol className="sr-only">
        {lots.map((l, i) => (
          <li key={l.id}>
            {kindLabel(l)} n° {i + 1} : {l.title}
            {l.description ? `. ${l.description}` : ""}
          </li>
        ))}
      </ol>

      {kinds.length > 1 && (
        <div className="shelf-tabs-row">
          <div ref={tabsRef} className="shelf-tabs" role="group" aria-label="Aller aux">
            <span ref={barRef} aria-hidden className="shelf-tab-bar" />
            {kinds.map((k) => (
              <button key={k.kind} type="button" data-kind={k.kind} aria-pressed="false" onClick={() => api.current?.jump(k.kind)} className="shelf-tab">
                {k.label} <span className="num opacity-70">{lots.filter((l) => l.kind === k.kind).length}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      <div
        ref={viewRef}
        tabIndex={0}
        role="group"
        aria-roledescription="étagère"
        aria-label="Lots de la tombola. Flèches gauche et droite pour parcourir, Entrée pour ouvrir."
        className="shelf-view"
      >
        <div ref={probeRef} aria-hidden className="shelf-probe" />
        <div ref={stageRef} aria-hidden className="shelf-stage">
          {tapes}
        </div>
        <button ref={ringRef} type="button" tabIndex={-1} onClick={() => api.current?.open()} className="shelf-ring" aria-label="Voir le lot">
          <Icon name="arrow" size={16} className="-rotate-45" />
        </button>
        <div ref={discRef} aria-hidden className="shelf-disc">
          <span>
            Voir
            <br />
            le lot
          </span>
        </div>
      </div>

      <div className="shelf-caption" aria-live="polite">
        <div ref={subRef} className="cap-mask caps text-terracotta-bright" />
        <div ref={titleRef} className="cap-mask display text-cream shelf-cap-title" />
        <div ref={posRef} className="cap-mask num text-sm tracking-[0.08em] text-muted" />
      </div>
      <div className="shelf-arrows">
        <button type="button" onClick={() => api.current?.move(-1)} aria-label="Lot précédent" className="shelf-arrow">
          <svg width="18" height="10" viewBox="0 0 18 10" fill="none" stroke="currentColor" strokeWidth="1.2" aria-hidden>
            <path d="M5 1 1 5l4 4M1 5h16" />
          </svg>
        </button>
        <button type="button" onClick={() => api.current?.move(1)} aria-label="Lot suivant" className="shelf-arrow">
          <svg width="18" height="10" viewBox="0 0 18 10" fill="none" stroke="currentColor" strokeWidth="1.2" aria-hidden>
            <path d="m13 1 4 4-4 4m4-4H1" />
          </svg>
        </button>
      </div>

      {mounted &&
        createPortal(
          <div ref={sheetRef} role="dialog" aria-modal="true" aria-labelledby="lot-title" className="lot-sheet">
            <button ref={closeRef} type="button" onClick={() => api.current?.close()} className="lot-close caps">
              <Icon name="close" size={14} /> Fermer
            </button>
            {p && detail !== null && (
              <div className="lot-grid">
                <div className="lot-text rise">
                  <div className="lot-mask">
                    <p className="caps text-terracotta-bright">
                      {kindLabel(p)} · N° {lotNumber(detail)}
                    </p>
                  </div>
                  <div className="lot-mask">
                    <h2 id="lot-title" className="display lot-title text-cream">
                      {p.title}
                    </h2>
                  </div>
                  <div className="lot-mask">
                    <p className="caps text-muted">
                      Tombola{drawLabel ? ` · ${drawLabel}` : ""}
                    </p>
                  </div>
                  <div className="lot-mask">
                    <p className="max-w-[42ch] text-lg text-sand">
                      {p.description || `À gagner au tirage de la tombola de la Nuit de la Traversée, avec un ticket à ${priceLabel}.`}
                    </p>
                  </div>
                  {ticketsOpen && (
                    <div className="lot-mask">
                      <button
                        type="button"
                        className="btn btn-primary mt-2"
                        onClick={() =>
                          api.current?.close(() => {
                            const el = document.getElementById("tickets");
                            el?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
                            el?.focus({ preventScroll: true });
                          })
                        }
                      >
                        Prendre des tickets · {priceLabel} <Icon name="arrow" size={16} />
                      </button>
                    </div>
                  )}
                </div>
                <div className="lot-poster">
                  <svg viewBox={`0 0 ${COVER_W} ${COVER_H}`} aria-hidden className="size-full">
                    <defs>
                      <filter id="lot-ink" x="-50%" y="-50%" width="200%" height="200%">
                        <feTurbulence type="fractalNoise" baseFrequency="0.011" numOctaves="3" seed="7" />
                        <feDisplacementMap in="SourceGraphic" scale="120" xChannelSelector="R" yChannelSelector="G" />
                      </filter>
                      <mask id="lot-mask" maskUnits="userSpaceOnUse" x="-200" y="-200" width="874" height="1300">
                        <g filter="url(#lot-ink)">
                          {BLOTS.map(([cx, cy], n) => (
                            <circle key={n} ref={(el) => void (blotRefs.current[n] = el)} cx={cx} cy={cy} r="0" fill="#fff" />
                          ))}
                        </g>
                      </mask>
                      <clipPath id="lot-clip">
                        <rect width={COVER_W} height={COVER_H} rx="3" />
                      </clipPath>
                    </defs>
                    <g clipPath="url(#lot-clip)" mask="url(#lot-mask)">
                      <CoverArt prize={p} index={detail} />
                    </g>
                  </svg>
                </div>
              </div>
            )}
          </div>,
          document.body,
        )}
    </section>
  );
}
