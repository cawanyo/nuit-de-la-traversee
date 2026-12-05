import { read } from "@/lib/db";

const stamp = (date: string, hhmm: string, addDay = false) => {
  const d = new Date(`${date}T${hhmm}:00`);
  if (addDay) d.setDate(d.getDate() + 1);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}T${p(d.getHours())}${p(d.getMinutes())}00`;
};

export async function GET() {
  const { event } = await read();
  const endsNextDay = event.end < event.doorsOpen;
  const ics = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Nuit de la Traversee//FR",
    "BEGIN:VEVENT",
    `UID:ndlt-${event.date}@nuitdelatraversee`,
    `DTSTAMP:${stamp(new Date().toISOString().slice(0, 10), "00:00")}`,
    `DTSTART;TZID=Europe/Paris:${stamp(event.date, event.doorsOpen)}`,
    `DTEND;TZID=Europe/Paris:${stamp(event.date, event.end, endsNextDay)}`,
    `SUMMARY:${event.name} — ${event.subtitle}`,
    `LOCATION:${[event.venueName, event.street, event.city].join(", ").replace(/,/g, "\\,")}`,
    "DESCRIPTION:Louange\\, chorales\\, Village des Saveurs et tombola.",
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");
  return new Response(ics, {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": 'attachment; filename="nuit-de-la-traversee.ics"',
    },
  });
}
