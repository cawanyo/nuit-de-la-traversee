import type { Prize } from "@/lib/types";
import { sized } from "@/lib/img";

/*
 * Every prize is drawn as a box: a narrow spine for the shelf and a front cover that turns out of it.
 * Both are plain SVG in the site's colours, so they stay sharp at any size. A prize with a photo
 * shows it on its cover in place of the drawn motif.
 * Each prize gets a palette and a motif from its position, so neighbours on the shelf never match.
 */

export const COVER_W = 474;
export const COVER_H = 900;
export const SPINE_W = 142;
export const SPINE_H = 840;

const PALETTES = [
  { bg: "#151210", fg: "#E6D2A8", accent: "#C9663F" },
  { bg: "#C9663F", fg: "#151210", accent: "#F2EADB" },
  { bg: "#E6D2A8", fg: "#151210", accent: "#A24E2F" },
  { bg: "#2B1612", fg: "#F2EADB", accent: "#DC7A51" },
  { bg: "#F2EADB", fg: "#151210", accent: "#C9663F" },
];

export const paletteOf = (i: number) => PALETTES[i % PALETTES.length];

// Trigonometry can differ in the last digit between server and browser: round so both render the same.
const round = (n: number) => Math.round(n * 100) / 100;

const SERIF = "var(--font-cormorant), Georgia, serif";
const SANS = "var(--font-jost), system-ui, sans-serif";

export const lotNumber = (i: number) => String(i + 1).padStart(2, "0");

/** Splits a title into lines of at most `max` characters, on word boundaries. */
function lines(text: string, max: number): string[] {
  const out: string[] = [];
  let cur = "";
  for (const w of text.split(/\s+/)) {
    if (!cur) cur = w;
    else if ((cur + " " + w).length <= max) cur += " " + w;
    else {
      out.push(cur);
      cur = w;
    }
  }
  if (cur) out.push(cur);
  return out;
}

/** The illustration area of a cover: one of six print-like motifs, in the cover's two inks. */
function Motif({ i, x, y, w, h, fg, accent }: { i: number; x: number; y: number; w: number; h: number; fg: string; accent: string }) {
  const cx = x + w / 2;
  const cy = y + h / 2;
  switch (i % 6) {
    case 0: // a sun rising over the horizon: the crossing into the new year
      return (
        <g>
          {[0, 1, 2, 3, 4].map((k) => (
            <path key={k} d={`M${cx - 60 - k * 34} ${y + h} a${60 + k * 34} ${60 + k * 34} 0 0 1 ${2 * (60 + k * 34)} 0`} fill="none" stroke={k === 0 ? accent : fg} strokeWidth={k === 0 ? 10 : 2} />
          ))}
          <circle cx={cx} cy={y + h} r="44" fill={accent} />
          <line x1={x} y1={y + h} x2={x + w} y2={y + h} stroke={fg} strokeWidth="2" />
        </g>
      );
    case 1: // waves
      return (
        <g fill="none" strokeWidth="2.5">
          {Array.from({ length: 9 }, (_, k) => {
            const yy = round(y + 20 + (k * (h - 40)) / 8);
            let d = `M${x} ${yy}`;
            for (let s = 0; s < 6; s++) d += ` q${w / 12} ${k % 2 ? -16 : 16} ${w / 6} 0`;
            return <path key={k} d={d} stroke={k === 4 ? accent : fg} strokeWidth={k === 4 ? 6 : 2.5} />;
          })}
        </g>
      );
    case 2: // starburst
      return (
        <g>
          {Array.from({ length: 36 }, (_, k) => {
            const a = (k / 36) * Math.PI * 2;
            const r1 = 34;
            const r2 = k % 2 ? 120 : 150;
            return <line key={k} x1={round(cx + Math.cos(a) * r1)} y1={round(cy + Math.sin(a) * r1)} x2={round(cx + Math.cos(a) * r2)} y2={round(cy + Math.sin(a) * r2)} stroke={fg} strokeWidth="2" />;
          })}
          <circle cx={cx} cy={cy} r="26" fill={accent} />
        </g>
      );
    case 3: // a field of dots, one picked out
      return (
        <g>
          {Array.from({ length: 7 * 5 }, (_, k) => {
            const col = k % 7;
            const row = Math.floor(k / 7);
            const px = round(x + 28 + (col * (w - 56)) / 6);
            const py = round(y + 30 + (row * (h - 60)) / 4);
            const pick = col === 4 && row === 1;
            return <circle key={k} cx={px} cy={py} r={pick ? 22 : 7} fill={pick ? accent : fg} />;
          })}
        </g>
      );
    case 4: // crescent moon and stars: the night itself
      return (
        <g>
          <circle cx={cx + 20} cy={cy} r="96" fill={accent} />
          <circle cx={cx + 62} cy={cy - 30} r="84" fill="currentColor" />
          {[
            [x + 40, y + 40],
            [x + w - 50, y + 60],
            [x + 70, y + h - 50],
            [x + w - 80, y + h - 30],
            [x + 30, cy],
          ].map(([sx, sy], k) => (
            <path key={k} d={`M${sx} ${sy - 9}L${sx + 3} ${sy - 3}L${sx + 9} ${sy}L${sx + 3} ${sy + 3}L${sx} ${sy + 9}L${sx - 3} ${sy + 3}L${sx - 9} ${sy}L${sx - 3} ${sy - 3}Z`} fill={fg} />
          ))}
        </g>
      );
    default: // stacked arches, like a doorway
      return (
        <g fill="none">
          {[0, 1, 2, 3].map((k) => {
            const r = 150 - k * 34;
            return <path key={k} d={`M${cx - r} ${y + h} V${y + h - 120 + k * 10} a${r} ${r} 0 0 1 ${2 * r} 0 V${y + h}`} stroke={k === 3 ? accent : fg} strokeWidth={k === 3 ? 8 : 2.5} />;
          })}
        </g>
      );
  }
}

/** The front of a box, as an SVG group in a 474 × 900 frame. */
export function CoverArt({ prize, index }: { prize: Prize; index: number }) {
  const { bg, fg, accent } = paletteOf(index);
  const len = prize.title.length;
  const size = len <= 18 ? 70 : len <= 34 ? 58 : len <= 60 ? 46 : 38;
  const rows = lines(prize.title, Math.floor(400 / (size * 0.45)));
  const kind = "LOT";
  return (
    <g color={bg}>
      <rect width={COVER_W} height={COVER_H} fill={bg} />
      <rect x="16" y="16" width={COVER_W - 32} height={COVER_H - 32} fill="none" stroke={fg} strokeOpacity="0.55" strokeWidth="1.5" />
      <text x="40" y="66" fill={fg} fontFamily={SANS} fontSize="15" fontWeight="500" letterSpacing="4">
        TOMBOLA
      </text>
      <text x={COVER_W - 40} y="66" fill={fg} fontFamily={SANS} fontSize="15" fontWeight="500" letterSpacing="4" textAnchor="end">
        N° {lotNumber(index)}
      </text>
      <line x1="40" y1="86" x2={COVER_W - 40} y2="86" stroke={fg} strokeWidth="1.5" />
      <text fill={fg} fontFamily={SERIF} fontSize={size} fontWeight="400" letterSpacing="-0.5">
        {rows.map((r, k) => (
          <tspan key={k} x="38" y={150 + size * 0.75 + k * size * 1.02}>
            {r}
          </tspan>
        ))}
      </text>
      {prize.image ? (
        <>
          {/* "slice" fills the frame and crops the overflow, like object-fit: cover. */}
          <image href={sized(prize.image, 384)} x="40" y="420" width={COVER_W - 80} height="370" preserveAspectRatio="xMidYMid slice" />
          <rect x="40" y="420" width={COVER_W - 80} height="370" fill="none" stroke={fg} strokeWidth="1.5" />
        </>
      ) : (
        <Motif i={index} x={40} y={500} w={COVER_W - 80} h={290} fg={fg} accent={accent} />
      )}
      <rect x="40" y="818" width={kind.length * 11.5 + 28} height="40" fill="none" stroke={fg} strokeWidth="1.5" />
      <text x="54" y="844" fill={fg} fontFamily={SANS} fontSize="15" fontWeight="500" letterSpacing="3.5">
        {kind}
      </text>
      <text x={COVER_W - 40} y="846" fill={fg} fontFamily={SERIF} fontSize="30" fontStyle="italic" textAnchor="end">
        31.12
      </text>
    </g>
  );
}

/** The spine of a box: a small motif, the title running down, the number and its kind. */
export function SpineArt({ prize, index }: { prize: Prize; index: number }) {
  const { bg, fg, accent } = paletteOf(index);
  const max = 30;
  const title = prize.title.length > max ? `${prize.title.slice(0, max - 1).trimEnd()}…` : prize.title;
  return (
    <svg viewBox={`0 0 ${SPINE_W} ${SPINE_H}`} preserveAspectRatio="none" aria-hidden className="block size-full">
      <rect width={SPINE_W} height={SPINE_H} fill={bg} />
      <rect x="8" y="8" width={SPINE_W - 16} height={SPINE_H - 16} fill="none" stroke={fg} strokeOpacity="0.5" strokeWidth="1.5" />
      <circle cx={SPINE_W / 2} cy="66" r="30" fill={accent} />
      <circle cx={SPINE_W / 2} cy="66" r="42" fill="none" stroke={fg} strokeWidth="1.5" />
      <text transform={`translate(${SPINE_W / 2 + 13} 128) rotate(90)`} fill={fg} fontFamily={SERIF} fontSize="38">
        {title}
      </text>
      <line x1="24" y1="700" x2={SPINE_W - 24} y2="700" stroke={fg} strokeWidth="1.5" />
      <text x={SPINE_W / 2} y="752" fill={fg} fontFamily={SERIF} fontSize="46" textAnchor="middle">
        {lotNumber(index)}
      </text>
      <rect x="28" y="776" width={SPINE_W - 56} height="34" fill="none" stroke={fg} strokeWidth="1.5" />
      <text x={SPINE_W / 2} y="799" fill={fg} fontFamily={SANS} fontSize="13" fontWeight="500" letterSpacing="2.5" textAnchor="middle">
        LOT
      </text>
    </svg>
  );
}

export function CoverSvg({ prize, index }: { prize: Prize; index: number }) {
  return (
    <svg viewBox={`0 0 ${COVER_W} ${COVER_H}`} preserveAspectRatio="none" aria-hidden className="block size-full">
      <CoverArt prize={prize} index={index} />
    </svg>
  );
}
