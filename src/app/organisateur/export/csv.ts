import { isAdmin } from "@/lib/auth";
import { statusLabel } from "@/lib/raffle";
import { read } from "@/lib/db";

const cell = (v: unknown) => {
  const s = v === undefined || v === null ? "" : String(v);
  // Neutralise spreadsheet formulas and quote every cell.
  const safe = /^[=+\-@]/.test(s) ? `'${s}` : s;
  return `"${safe.replace(/"/g, '""')}"`;
};
const csv = (rows: unknown[][]) => "﻿" + rows.map((r) => r.map(cell).join(";")).join("\r\n");

export async function exportCsv(type: "inscriptions" | "precommandes" | "tombola") {
  if (!(await isAdmin())) return new Response("Non autorisé", { status: 401 });
  const db = await read();
  let body: string;
  if (type === "inscriptions") {
    body = csv([
      ["Numéro", "Prénom", "Nom", "Email", "Téléphone", "Personnes", "Église", "Note", "Statut", "Arrivé", "Reçue le"],
      ...db.registrations.map((r) => [r.id.toUpperCase(), r.firstName, r.lastName, r.email, r.phone, r.guests, r.church, r.note, r.status, r.checkedIn ? "oui" : "non", r.createdAt]),
    ]);
  } else if (type === "precommandes") {
    const detail = (o: (typeof db.preorders)[number]) =>
      o.lines
        .map((l) => (l.kind === "dish" ? `${l.quantity} × ${l.name}` : `${l.name} (${l.choices.map((c) => c.name).join(", ")})`))
        .join(" ; ");
    body = csv([
      ["Numéro", "Nom", "Email", "Commande", "Total (€)", "Note", "Statut", "Reçue le"],
      ...db.preorders.map((o) => [o.id.toUpperCase(), o.name, o.email, detail(o), (o.totalCents / 100).toFixed(2).replace(".", ","), o.note, o.status, o.createdAt]),
    ]);
  } else {
    body = csv([
      ["Réservation", "Nom", "Email", "Tickets", "Numéros", "Montant (€)", "Paiement", "Statut", "Reçue le", "Payée le"],
      ...db.ticketOrders.map((o) => [o.id.toUpperCase(), o.name, o.email, o.quantity, o.numbers.join(" "), (o.amountCents / 100).toFixed(2).replace(".", ","), o.payment ?? "sur place", statusLabel(o), o.createdAt, o.paidAt ?? ""]),
    ]);
  }
  return new Response(body, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${type}-${new Date().toISOString().slice(0, 10)}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
