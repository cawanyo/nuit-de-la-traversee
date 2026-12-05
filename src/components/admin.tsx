import Link from "next/link";
import { Icon } from "./Icon";

export function AdminHeader({ title, sub, children }: { title: string; sub?: string; children?: React.ReactNode }) {
  return (
    <header className="mb-10 flex flex-wrap items-end justify-between gap-6 border-b border-line pb-8">
      <div className="grid gap-2">
        <h1 className="display text-[clamp(2.25rem,4vw,3.25rem)] leading-none text-cream">{title}</h1>
        {sub && <p className="text-sand">{sub}</p>}
      </div>
      {children && <div className="flex flex-wrap gap-3">{children}</div>}
    </header>
  );
}

export function Stat({ label, value, detail, href }: { label: string; value: string; detail?: string; href?: string }) {
  const body = (
    <>
      <p className="caps text-[0.64rem] text-muted">{label}</p>
      <p className="display num mt-3 text-5xl leading-none text-cream">{value}</p>
      {detail && <p className="mt-3 text-sm text-sand">{detail}</p>}
    </>
  );
  return href ? (
    <Link href={href} className="lift panel block p-6">
      {body}
    </Link>
  ) : (
    <div className="panel p-6">{body}</div>
  );
}

export function Empty({ icon, title, text }: { icon: string; title: string; text: string }) {
  return (
    <div className="grid justify-items-center gap-3 border border-dashed border-line px-6 py-16 text-center">
      <Icon name={icon} size={28} className="text-champagne" />
      <p className="display text-2xl text-cream">{title}</p>
      <p className="max-w-sm text-sm text-sand">{text}</p>
    </div>
  );
}

export function Badge({ tone, children }: { tone: "ok" | "warn" | "off"; children: React.ReactNode }) {
  const cls =
    tone === "ok"
      ? "border-ok/40 text-ok"
      : tone === "warn"
        ? "border-champagne/40 text-champagne"
        : "border-line text-muted";
  return <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs ${cls}`}>{children}</span>;
}

/** Table wrapper: scrolls sideways on narrow screens instead of breaking the layout. */
export function DataTable({ children, label }: { children: React.ReactNode; label: string }) {
  return (
    <div className="overflow-x-auto rounded-[3px] border border-line" role="region" aria-label={label} tabIndex={0}>
      <table className="num w-full min-w-[720px] border-collapse text-left text-[0.95rem] [&_td]:border-t [&_td]:border-line [&_td]:px-4 [&_td]:py-3 [&_th]:bg-ink-1 [&_th]:px-4 [&_th]:py-3 [&_th]:text-[0.68rem] [&_th]:font-medium [&_th]:uppercase [&_th]:tracking-[0.18em] [&_th]:text-muted [&_tr:hover_td]:bg-ink-1/60">
        {children}
      </table>
    </div>
  );
}

export const iconButton =
  "inline-grid size-9 place-items-center rounded-[3px] border border-line text-sand transition-colors hover:border-champagne hover:text-champagne";
