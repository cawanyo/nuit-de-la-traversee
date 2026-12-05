// Shown for the instant between a click and the page's live data arriving.
export default function Loading() {
  return (
    <div className="grid min-h-[100svh] place-items-center" aria-busy="true" aria-label="Chargement">
      <span className="size-8 animate-spin rounded-full border border-line border-t-champagne" />
    </div>
  );
}
