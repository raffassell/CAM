import Papa from "papaparse";
const columns = [
  "Studio",
  "Citta",
  "Recensioni",
  "Num_Recensioni",
  "Telefono",
  "Sito",
  "Email",
  "Meta_Pixel_Presente",
  "Servizio_Estratto",
  "Esca_Meta_Ad",
];
export function studi(text) {
  const raw = Papa.parse(text.replace(/^\uFEFF/, ""), {
    header: true,
    skipEmptyLines: "greedy",
    transformHeader: (s) => s.trim(),
  });
  if (!columns.every((k) => raw.meta.fields?.includes(k))) return null;
  if (raw.errors.length)
    throw Error("Verifica colonne e delimitatori del file.");
  const rows = raw.data.map((row) =>
    Object.fromEntries(columns.map((k) => [k, (row[k] || "").trim()])),
  );
  const count = new Map();
  for (const r of rows) {
    const e = r.Email.toLowerCase();
    count.set(e, (count.get(e) || 0) + 1);
  }
  const phones = new Set();
  return rows.map((r) => {
    const email = r.Email.toLowerCase(),
      num = r.Telefono.replace(/\D/g, "");
    const reasons = [];
    if (!/^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/.test(email))
      reasons.push("email mancante o formato errato");
    if (
      /@(example\.(com|org|net)|esempio\.(it|com)|test\.invalid|email\.com)$/.test(
        email,
      )
    )
      reasons.push("possibile indirizzo di esempio");
    if (email && count.get(email) > 1)
      reasons.push("email condivisa da più studi");
    if (/(@|\.)pec\.|no-?reply@/.test(email))
      reasons.push("PEC o casella automatica");
    const phone = num && phones.has(num) ? "" : r.Telefono;
    if (num && !phone) reasons.push("telefono già presente");
    if (num) phones.add(num);
    const pixel =
      r.Meta_Pixel_Presente === "NO"
        ? "non rilevato"
        : r.Meta_Pixel_Presente === "SI"
          ? "segnalato"
          : "ignoto";
    const priority =
      r.Meta_Pixel_Presente === "NO" &&
      Number(r.Recensioni) >= 4.8 &&
      Number(r.Num_Recensioni) >= 50;
    return {
      name: r.Studio,
      sector: "Odontoiatria",
      site: r.Sito,
      email: reasons.some((s) => !s.startsWith("telefono")) ? "" : email,
      phone,
      notes: [
        r.Citta,
        r.Recensioni &&
          "Valutazione " +
            r.Recensioni +
            " su 5 (" +
            r.Num_Recensioni +
            " recensioni)",
        "Meta Pixel " + pixel + " nel CSV, da verificare",
        r.Servizio_Estratto,
        priority && "Priorità di analisi",
        reasons.length && "Verificare recapiti",
        r.Esca_Meta_Ad && "Bozza originale · " + r.Esca_Meta_Ad,
      ]
        .filter(Boolean)
        .join(" | "),
      priority,
      reasons,
      original: r,
    };
  });
}
export function ready(rows) {
  return rows.map(({ name, sector, email, site, phone, notes }) => ({
    name,
    sector,
    email,
    site,
    phone,
    notes,
  }));
}
export function output(rows, type) {
  const data =
    type === "checks"
      ? rows
          .filter((r) => r.reasons.length)
          .map((r) => ({ ...r.original, Motivo: r.reasons.join(", ") }))
      : ready(rows.filter((r) => type !== "priority" || r.priority)).map(
          (r) => ({
            Azienda: r.name,
            Settore: r.sector,
            Email: r.email,
            Sito: r.site,
            Telefono: r.phone,
            Note: r.notes,
          }),
        );
  if (!data.length) return "";
  return (
    "\uFEFF" +
    Papa.unparse(data, {
      quotes: true,
      escapeFormulae: /^[=\-@\t\r]|^\+(?![0-9 ]+$)/,
    })
  );
}
