import { day, consent } from "./core.js";
import { due, mail } from "./aura.js";
export async function processAura(d, gmail, save, log, send, issue) {
  d.usage.Aura = (d.usage.Aura || []).filter((t) => t > Date.now() - day);
  d.limits.Aura = 20;
  for (const l of d.leads
    .filter((x) => x.aura)
    .sort((a, b) => a.aura.created - b.aura.created)) {
    const a = l.aura,
      i = a.sent.length;
    if (l.reply || l.replyAt || a.stop || l.booking || l.meeting) continue;
    if (i && Date.now() - a.sent.at(-1) > 30 * day) continue;
    if (!i && !due(l, d, Date.now())) continue;
    const since = Math.min(l.sent || Infinity, a.sent[0] || a.created);
    try {
      const r = await gmail(
        "?includeSpamTrash=true&q=" +
          encodeURIComponent(
            "from:" + l.email + " after:" + Math.floor(since / 1000),
          ),
      );
      if (r.messages?.length) {
        const m = await gmail(
          "/" + r.messages[0].id + "?format=full&fields=snippet",
        );
        l.reply = m.snippet || "Risposta Aura, verifica Gmail";
        l.replyAt = Date.now();
        a.stop = true;
        if (
          /stop|unsubscribe|disiscriv|rimuov|cancell|non (contatt|scriv|desider)/i.test(
            l.reply,
          )
        )
          Object.assign(l, consent(l, "Disiscrizione", "Gmail Aura"));
        log("Aura · risposta ricevuta, sequenza sospesa");
        await save();
        continue;
      }
    } catch (e) {
      issue("lettura risposte Aura", e);
      continue;
    }
    if (
      !send ||
      !d.auraEnabled ||
      !d.calSeen ||
      !due(l, d, Date.now()) ||
      d.usage.Aura.length >= 20
    )
      continue;
    const { subject, body } = mail(l, i);
    const b64 = (s) => Buffer.from(s).toString("base64");
    const raw = Buffer.from(
      [
        "To: " + l.email,
        "Subject: =?UTF-8?B?" + b64(subject) + "?=",
        "MIME-Version: 1.0",
        "Content-Type: text/plain; charset=UTF-8",
        "Content-Transfer-Encoding: base64",
        "",
        b64(body)
          .match(/.{1,76}/g)
          .join("\r\n"),
      ].join("\r\n"),
    ).toString("base64url");
    a.pending = Date.now();
    d.usage.Aura.push(a.pending);
    await save();
    try {
      const m = await gmail("/send", { raw });
      if (!m.id) throw Error();
      a.sent.push(Date.now());
      delete a.pending;
      log("Aura · email " + (i + 1) + "/7 accettata da Gmail");
    } catch (e) {
      issue("invio Aura da verificare", e);
    }
    await save();
  }
}
