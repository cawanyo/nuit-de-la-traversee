"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Icon } from "../Icon";
import type { Stage } from "./scene";

export type HeroFact = { icon: string; label: string; value: string };

const SLIDES = [
  { name: "Minuit", line: "Le compte à rebours se fait ensemble, toute la salle debout." },
  { name: "Le chœur", line: "Chorales invitées et louange jusqu'au passage à la nouvelle année." },
  { name: "Le Village", line: "Traiteur, cafétéria et bar à cocktails ouverts toute la nuit." },
];

const AUTOPLAY_MS = 7000;

const RM = "(prefers-reduced-motion: reduce)";
const subscribeRM = (cb: () => void) => {
  const mq = window.matchMedia(RM);
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
};
const useReducedMotion = () =>
  useSyncExternalStore(subscribeRM, () => window.matchMedia(RM).matches, () => false);

export function Hero({ dateLabel, facts }: { dateLabel: string; facts: HeroFact[] }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stageRef = useRef<Stage | null>(null);
  const [slide, setSlide] = useState(0);
  const reduced = useReducedMotion();
  const [userPlaying, setPlaying] = useState(true);
  const playing = userPlaying && !reduced;
  const [gl, setGl] = useState<"loading" | "ok" | "off">("loading");

  useEffect(() => {
    const mq = window.matchMedia(RM);
    let disposed = false;
    let ro: ResizeObserver | undefined;
    import("./scene")
      .then(({ createStage }) => {
        if (disposed || !canvasRef.current) return;
        try {
          stageRef.current = createStage(canvasRef.current, { reducedMotion: mq.matches });
          ro = new ResizeObserver(() => stageRef.current?.resize());
          ro.observe(canvasRef.current);
          setGl("ok");
        } catch {
          setGl("off");
        }
      })
      .catch(() => setGl("off"));
    return () => {
      disposed = true;
      ro?.disconnect();
      stageRef.current?.dispose();
      stageRef.current = null;
    };
  }, []);

  useEffect(() => stageRef.current?.setSlide(slide), [slide, gl]);
  useEffect(() => stageRef.current?.setPlaying(playing), [playing, gl]);

  useEffect(() => {
    if (!playing) return;
    const id = window.setTimeout(() => setSlide((s) => (s + 1) % SLIDES.length), AUTOPLAY_MS);
    return () => window.clearTimeout(id);
  }, [playing, slide]);

  const onPointer = useCallback((e: React.PointerEvent) => {
    if (e.pointerType !== "mouse") return;
    const r = e.currentTarget.getBoundingClientRect();
    stageRef.current?.setPointer(((e.clientX - r.left) / r.width) * 2 - 1, ((e.clientY - r.top) / r.height) * 2 - 1);
  }, []);

  const go = (i: number) => setSlide((i + SLIDES.length) % SLIDES.length);

  return (
    <section
      aria-label="Présentation de la soirée"
      className="relative isolate flex min-h-[100svh] flex-col overflow-hidden pt-[var(--header-h)]"
      onPointerMove={onPointer}
      onPointerLeave={() => stageRef.current?.setPointer(0, 0)}
    >
      {/* Light falling on the stage */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-10"
        style={{
          background:
            "radial-gradient(60% 55% at 72% 42%, rgb(201 102 63 / 0.16), transparent 70%), radial-gradient(40% 40% at 20% 10%, rgb(230 210 168 / 0.07), transparent 70%), linear-gradient(180deg, #0a0908 0%, #100d0b 60%, #0a0908 100%)",
        }}
      />
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-[var(--header-h)] -z-10 h-px bg-line" />

      <div className="wrap relative grid flex-1 grid-rows-[auto_1fr] items-center gap-4 py-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] lg:grid-rows-1 lg:gap-8 lg:py-10">
        {/* Words */}
        <div className="relative z-10 order-2 grid content-center gap-7 lg:order-1">
          <p className="caps enter text-champagne" style={{ "--i": 0 } as React.CSSProperties}>
            {dateLabel}
          </p>
          <h1 className="display enter text-display text-cream" style={{ "--i": 1 } as React.CSSProperties}>
            Nuit de la <em className="font-normal italic text-champagne">Traversée</em>
          </h1>
          <p className="enter max-w-md text-lg text-sand" style={{ "--i": 2 } as React.CSSProperties}>
            La soirée gospel du 31 décembre. Louange, chorales, Village des Saveurs et tombola pour passer
            minuit ensemble.
          </p>
          <div className="enter flex flex-wrap gap-3" style={{ "--i": 3 } as React.CSSProperties}>
            <Link href="/inscription" className="btn btn-primary">
              S&apos;inscrire à la soirée <Icon name="arrow" size={16} />
            </Link>
            <Link href="/programme" className="btn btn-ghost">
              Voir le programme
            </Link>
          </div>
        </div>

        {/* Stage */}
        <div className="relative order-1 h-[42svh] min-h-[260px] lg:order-2 lg:h-[min(68svh,640px)]">
          <canvas
            ref={canvasRef}
            className={`absolute inset-0 size-full transition-opacity duration-[1400ms] ease-[var(--ease-out-expo)] ${
              gl === "ok" ? "opacity-100" : "opacity-0"
            }`}
            role="img"
            aria-label={`Objet en 3D : ${SLIDES[slide].name}`}
          />
          {gl === "off" && (
            <div aria-hidden className="absolute inset-0 grid place-items-center">
              <span className="display num text-[clamp(5rem,16vw,11rem)] leading-none text-champagne/90">00:00</span>
            </div>
          )}

          {/* Slide counter, like a stage cue */}
          <div className="absolute bottom-0 right-0 z-10 flex items-center gap-4 sm:bottom-4">
            <div className="text-right" aria-live="polite">
              <p className="display num text-4xl leading-none text-cream">
                {String(slide + 1).padStart(2, "0")}
                <span className="text-xl text-muted"> / {String(SLIDES.length).padStart(2, "0")}</span>
              </p>
              <p className="caps mt-2 text-champagne">{SLIDES[slide].name}</p>
            </div>
          </div>
          <div className="absolute bottom-0 left-0 z-10 flex items-center gap-1 sm:bottom-4">
            <button type="button" onClick={() => go(slide - 1)} className="grid size-11 place-items-center rounded-full border border-line text-sand transition-colors hover:border-champagne hover:text-champagne" aria-label="Objet précédent">
              <Icon name="arrow" size={16} className="rotate-180" />
            </button>
            <button type="button" onClick={() => go(slide + 1)} className="grid size-11 place-items-center rounded-full border border-line text-sand transition-colors hover:border-champagne hover:text-champagne" aria-label="Objet suivant">
              <Icon name="arrow" size={16} />
            </button>
            {!reduced && (
              <button type="button" onClick={() => setPlaying((p) => !p)} className="grid size-11 place-items-center text-muted transition-colors hover:text-champagne" aria-label={playing ? "Mettre en pause l'animation" : "Relancer l'animation"} aria-pressed={!playing}>
                <Icon name={playing ? "pause" : "play"} size={16} />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Facts row along the foot of the hero */}
      <div className="relative z-10 border-t border-line bg-ink/40 backdrop-blur-sm">
        <div className="wrap grid gap-x-8 sm:grid-cols-3">
          {facts.map((f, i) => (
            <div key={f.label} className="enter flex items-center gap-4 border-b border-line py-4 last:border-b-0 sm:border-b-0 sm:py-6" style={{ "--i": 4 + i } as React.CSSProperties}>
              <span className="grid size-10 shrink-0 place-items-center rounded-full border border-line text-champagne">
                <Icon name={f.icon} size={18} />
              </span>
              <div className="min-w-0">
                <p className="caps text-[0.64rem] text-muted">{f.label}</p>
                <p className="num truncate text-cream">{f.value}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
      <p className="sr-only">{SLIDES[slide].line}</p>
    </section>
  );
}
