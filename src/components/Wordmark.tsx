import Image from "next/image";

/** The ICC Toulouse logo beside the name of the night. */
export function Wordmark({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-3 ${className}`}>
      <Image src="/img/logo/icc-toulouse.png" alt="ICC Toulouse" width={388} height={200} priority className="h-11 w-auto shrink-0 sm:h-[3.25rem]" />
      <span aria-hidden className="h-6 w-px shrink-0 bg-line" />
      <span className="caps text-[0.68rem] tracking-[0.34em] text-cream">Nuit de la Traversée</span>
    </span>
  );
}
