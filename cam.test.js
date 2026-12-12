import test from "node:test";
import assert from "node:assert/strict";
import {
  csv,
  unique,
  lead,
  eligible,
  day,
  consent,
  drafts,
  allowed,
  score,
} from "./core.js";
import { feed, analyze, read } from "./public.js";
const l = lead({ name: "Test", email: "a@example.org" });
const a = { ...consent(l, "Consenso", "modulo"), ...drafts(l), active: true };
test("CSV italiano e deduplicazione", () => {
  const r = csv(
    "Ragione sociale;E-mail;consenso\nAlfa;a@example.org;si\nBeta;A@example.org;si",
  );
  assert.equal(unique(r).length, 1);
  assert.equal(r[0].name, "Alfa");
  assert(!allowed(r[0], []));
});
test("consenso necessario, legato a email e prova", () => {
  assert(eligible(a, [a]));
  for (const patch of [
    { active: false },
    { proof: "" },
    { authorized: "" },
    { permission: "Opposizione" },
    { email: "b@example.org" },
    { email: "a@example.org\r\nBcc:x@example.org" },
    { reply: "ok" },
    { pending: 1 },
    { stage: 4 },
    { sent: Date.now() },
  ])
    assert(!eligible({ ...a, ...patch }, []));
});
test("disiscrizione permanente", () =>
  assert(!allowed(a, [consent(a, "Disiscrizione", "STOP")])));
test("sollecito singolo", () => {
  const b = { ...a, sent: Date.now() - day * 5 };
  assert(eligible(b, []));
  assert(!eligible({ ...b, followed: 1 }, []));
});
test("punteggio", () => assert(score(a) > score({})));
test("segnali html e RSS", () => {
  assert.match(analyze("<script>fbq(1)</script>"), /Meta Pixel — rilevato/);
  assert.equal(
    feed(
      "<rss><item><title>Marketing</title><link>https://example.org</link></item></rss>",
      /Marketing/,
    ).length,
    1,
  );
});
test("blocca indirizzi locali e HTTP", async () => {
  for (const u of ["https://127.0.0.1", "http://example.org", "https://[::1]"])
    await assert.rejects(read(u));
});
