const euro = new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" });

export const formatEuro = (cents: number) =>
  euro.format(cents / 100).replace(/,00\s/, " ");

export const formatTime = (hhmm: string) => {
  const [h, m] = hhmm.split(":");
  return m === "00" ? `${Number(h)} h` : `${Number(h)} h ${m}`;
};

export const formatLongDate = (iso: string) =>
  new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(
    new Date(`${iso}T12:00:00`),
  );

export const formatShortDate = (iso: string) =>
  new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long" }).format(new Date(`${iso}T12:00:00`));

export const formatDateTime = (iso: string) =>
  new Intl.DateTimeFormat("fr-FR", { dateStyle: "short", timeStyle: "short" }).format(new Date(iso));

export const isPlaceholder = (s: string) => /à confirmer|à préciser|prochainement/i.test(s);
