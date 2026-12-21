import test from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import worker, { events, reserve, signed } from "./instagram.js";
import { phone, ready } from "./social.js";
test("WhatsApp, prefissi, contatti duplicati e stop", () => {
  const l = { phone: "333 1234567", stage: 0 };
  assert.equal(phone(l.phone), "393331234567");
  assert.equal(phone("0039 02 12345678"), "390212345678");
  assert.equal(phone("abc"), "");
  assert.ok(ready(l, [l]));
  assert.ok(
    !ready(l, [l, { phone: "+39 3331234567", wa: { status: "STOP" } }]),
  );
});
const item = {
  user: "21",
  key: "42",
  text: "INFO",
  kind: "Commento",
  at: Date.now(),
};
const env = { IG_SEND: "true" };
test("5 tentativi, replay, STOP, scadenza, prenotazione", () => {
  const d = { leads: [] };
  for (let i = 1; i <= 6; i++)
    assert.equal(reserve(d, { ...item, user: String(i) }, env).send, i <= 5);
  assert.equal(reserve(d, { ...item, user: "1" }, env), undefined);
  const x = { leads: [] };
  assert.equal(reserve(x, { ...item, text: "STOP" }, env).send, false);
  assert.equal(reserve(x, { ...item, key: "2" }, env).send, false);
  assert.equal(reserve({ leads: [] }, { ...item, at: 1 }, env).send, false);
  const y = { leads: [] };
  reserve(y, item, {});
  y.leads[0].booking = { status: "booked" };
  assert.equal(reserve(y, { ...item, key: "3" }, env).send, false);
});
test("Meta, webhook firmato e risposta privata singola con API simulate", async (t) => {
  const body = {
    object: "instagram",
    entry: [
      {
        id: "123",
        time: Date.now(),
        changes: [
          {
            field: "comments",
            value: { id: "444", text: "CHECKUP", from: { id: "77" } },
          },
        ],
      },
    ],
  };
  assert.equal(events(body, "888").length, 0);
  const raw = JSON.stringify(body),
    sig = "sha256=" + createHmac("sha256", "test").update(raw).digest("hex");
  assert.ok(!(await signed(raw + " ", "test", sig)));
  let row = { rev: 0, data: { leads: [] } },
    sent = 0;
  t.mock.method(globalThis, "fetch", async (url, o) => {
    if (url.startsWith("https://graph.instagram.com/")) {
      assert.deepEqual(JSON.parse(o.body).recipient, { comment_id: "444" });
      sent++;
      return Response.json({ message_id: "ok" });
    }
    if (o.method === "PATCH") row = JSON.parse(o.body);
    return Response.json([row]);
  });
  for (let i = 0; i < 2; i++) {
    const r = await worker.fetch(
      new Request("https://example.org/instagram", {
        method: "POST",
        body: raw,
        headers: { "x-hub-signature-256": sig },
      }),
      {
        ...env,
        IG_ID: "123",
        SUPABASE_URL: "https://abc.supabase.co",
        SUPABASE_SECRET: "test",
        IG_TOKEN: "mock",
        APP_SECRET: "test",
        GRAPH_VERSION: "v22.0",
      },
    );
    assert.equal(r.status, 200);
  }
  assert.equal(sent, 1);
  assert.equal(row.data.leads[0].ig.status, "Inviato");
});
import {
  draftFor,
  socialState,
  setSocial,
  socialDue,
  socialQueue,
  socialFollowUps,
} from "./social.js";
test("messaggi LinkedIn/Facebook personalizzati", () => {
  const l = {
    name: "Clinica Sorriso con un nome davvero molto lungo da accorciare bene",
    sector: "Odontoiatria",
    city: "Milano",
    scan: { flags: { Prenotazione: false, CTA: true } },
  };
  const note = draftFor(l, "linkedin", "note");
  assert.ok(note.length <= 300);
  assert.match(note, /prime visite/);
  assert.match(draftFor(l, "linkedin"), /non si prenota online/);
  assert.match(draftFor(l, "facebook"), /Buongiorno Clinica Sorriso/);
  assert.match(draftFor({ name: "X" }, "facebook"), /Aura Revenue Partners/);
});
test("stati social, follow-up e coda", () => {
  const now = Date.parse("2026-12-21T12:00:00Z"),
    dayMs = 86400000;
  let l = {
    name: "Alfa",
    linkedin: "https://www.linkedin.com/company/alfa",
    facebook: "https://www.facebook.com/alfa",
  };
  assert.equal(socialState(l, "linkedin").status, "Da contattare");
  assert.ok(socialQueue(l, "linkedin"));
  l = { ...l, ...setSocial(l, "linkedin", "Richiesta inviata", now - 5 * dayMs) };
  assert.ok(!socialQueue(l, "linkedin"));
  assert.ok(socialDue(l, "linkedin", now));
  assert.deepEqual(socialFollowUps(l, now), ["linkedin"]);
  assert.ok(!socialDue(l, "linkedin", now - 2 * dayMs));
  const stoppedLead = { ...l, ...setSocial(l, "facebook", "STOP", now) };
  assert.equal(stoppedLead.hold, true);
  assert.equal(stoppedLead.active, false);
  assert.ok(!socialQueue(stoppedLead, "facebook"));
  assert.equal(socialState(stoppedLead, "facebook").history.length, 1);
  const no = setSocial(l, "facebook", "Non interessato", now);
  assert.equal(no.hold, true);
  assert.equal(no.active, undefined);
});
