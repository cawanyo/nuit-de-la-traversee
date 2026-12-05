export function Wordmark({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-3 ${className}`}>
      <svg width="26" height="26" viewBox="0 0 32 32" aria-hidden="true" className="shrink-0">
        <circle cx="16" cy="16" r="14.5" fill="none" stroke="var(--color-champagne)" strokeWidth="1" />
        <path d="M16 4.5v23" stroke="var(--color-terracotta)" strokeWidth="1.2" />
        <path d="M6.5 20.5c3-4 6.2-6 9.5-6s6.5 2 9.5 6" fill="none" stroke="var(--color-champagne)" strokeWidth="1" />
      </svg>
      <span className="caps text-[0.68rem] tracking-[0.34em] text-cream">Nuit de la Traversée</span>
    </span>
  );
}
