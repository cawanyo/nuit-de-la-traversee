"use client";

import { useEffect, useState } from "react";

function parts(target: number) {
  const ms = Math.max(0, target - Date.now());
  const s = Math.floor(ms / 1000);
  return { d: Math.floor(s / 86400), h: Math.floor((s % 86400) / 3600), m: Math.floor((s % 3600) / 60), s: s % 60, done: ms === 0 };
}

/** Counts down to midnight after the event date, in the visitor's own clock. */
export function Countdown({ date }: { date: string }) {
  const [target] = useState(() => new Date(`${date}T00:00:00`).getTime() + 86_400_000);
  const [p, setP] = useState<ReturnType<typeof parts> | null>(null);

  useEffect(() => {
    const tick = () => setP(parts(target));
    const first = window.setTimeout(tick, 0);
    const id = window.setInterval(tick, 1000);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(id);
    };
  }, [target]);

  const cells: [string, number | undefined][] = [
    ["jours", p?.d],
    ["heures", p?.h],
    ["minutes", p?.m],
    ["secondes", p?.s],
  ];

  if (p?.done) return <p className="display text-4xl text-champagne">Bonne année. La Traversée est faite.</p>;

  return (
    <div role="timer" aria-label="Temps restant avant minuit" className="grid grid-cols-4 gap-px overflow-hidden rounded-[3px] border border-line bg-line">
      {cells.map(([label, v]) => (
        <div key={label} className="grid gap-1 bg-ink-1 px-1 py-5 text-center sm:px-5">
          <span className="display num text-[clamp(2.25rem,5vw,3.5rem)] leading-none text-cream" aria-hidden={label === "secondes"}>
            {v === undefined ? "––" : String(v).padStart(2, "0")}
          </span>
          <span className="caps text-[0.6rem] tracking-[0.14em] text-muted sm:tracking-[0.28em]">{label}</span>
        </div>
      ))}
    </div>
  );
}
