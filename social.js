export function phone(value) {
  const s = String(value || "")
    .replace(/[().\s-]/g, "")
    .replace(/^00/, "+");
  if (/^\+[1-9]\d{7,14}$/.test(s)) return s.slice(1);
  if (/^39[03]\d{8,9}$/.test(s)) return s;
  return /^[03]\d{8,9}$/.test(s) ? "39" + s : "";
}
export function ready(l, all) {
  const n = phone(l.phone);
  return (
    !!n &&
    !l.hold &&
    !l.aura &&
    !l.ig &&
    !l.booking &&
    !l.meeting &&
    !l.sent &&
    !l.pending &&
    !l.active &&
    !l.reply &&
    l.stage < 2 &&
    !all.some(
      (v) =>
        phone(v.phone) === n &&
        (v.wa?.status ||
          v.sent ||
          v.active ||
          v.pending ||
          v.reply ||
          v.meeting ||
          v.booking ||
          v.hold ||
          v.stage >= 2 ||
          ["Opposizione", "Disiscrizione"].includes(v.permission)),
    )
  );
}
export function draft(l) {
  const focus = /dent|odont/i.test(l.sector)
    ? "quante richieste diventano prime visite"
    : /estet|fitness|palestr/i.test(l.sector)
      ? "quante richieste diventano appuntamenti"
      : "quanti contatti si trasformano in clienti";
  return (
    "Buongiorno, sono Claudia di Aura Revenue Partners. Per " +
    l.name +
    " partirei da un dato concreto, " +
    focus +
    ". Posso inviarvi un breve check-up gratuito con tre idee per migliorare questo passaggio tenendo sotto controllo costi e margini?"
  );
}
