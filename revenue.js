import { rome } from "./daily.js";
import { day } from "./core.js";
export function age(a, now = Date.now()) {
  const from = Date.parse(a.start),
    today = Date.parse(rome(now)),
    until = a.end ? Math.min(today, Date.parse(a.end)) : today;
  return !Number.isFinite(until - from) || from > until
    ? null
    : Math.floor((until - from) / day);
}
export function angle(a) {
  const text = [a.title, a.body, a.cta].join(" ");
  return (
    [
      /gratis|gratuit|senza impegno/i.test(text) && "Prova senza rischio",
      /oggi|ultim|scade/i.test(text) && "Urgenza",
      /sconto|%|offerta/i.test(text) && "Prezzo",
      /recension|testimonian|clienti soddisfatti/i.test(text) &&
        "Prova sociale",
    ]
      .filter(Boolean)
      .join(" · ") || "Da interpretare"
  );
}
export function link(net, raw) {
  try {
    const u = new URL(raw);
    if (
      u.protocol === "https:" &&
      !u.username &&
      !u.password &&
      (u.hostname === net + ".com" || u.hostname.endsWith("." + net + ".com"))
    )
      return u.origin + u.pathname;
  } catch {}
  return "";
}
export function stats(rows, from, to) {
  const inside = (t) => !!t && rome(t) >= from && rome(t) <= to;
  const count = (k) => rows.filter((l) => inside(l[k])).length;
  const money = (stage, k) =>
    rows.reduce(
      (s, l) =>
        s + (l.stage === stage && inside(l.valueAt) ? Number(l[k]) || 0 : 0),
      0,
    );
  return {
    "Nuovi lead": count("created"),
    "Prime email": count("sent"),
    "Follow-up": count("followOne") + count("followTwo") + count("followed"),
    Risposte: count("replyAt"),
    Positive: rows.filter(
      (l) => inside(l.replyAt) && /^interesse/i.test(l.classification || ""),
    ).length,
    "Call in agenda": count("meeting"),
    "Nuovi clienti": rows.filter((l) => l.stage === 4 && inside(l.wonAt))
      .length,
    "Fatturato €": money(4, "amount"),
    "Pipeline €": money(3, "amount"),
  };
}
export function ideas(l) {
  const f = l.scan?.flags;
  return [
    f?.CTA
      ? "Testare una sola azione principale nella prima schermata."
      : "Verificare da smartphone quanto è facile trovare il primo passo.",
    f?.Prenotazione
      ? "Misurare quante prenotazioni diventano appuntamenti effettivi."
      : "Provare due fasce orarie già nel primo scambio e misurare gli appuntamenti confermati.",
    "Confrontare il costo per nuovo cliente con il margine per vendita prima di aumentare la spesa.",
  ];
}
