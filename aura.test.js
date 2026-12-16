import test from "node:test";
import assert from "node:assert/strict";
import { blank, day } from "./core.js";
import { days, ingestAura, mail, calendar, due, status } from "./aura.js";
import { processAura } from "./aura-worker.js";
import { reason } from "./daily.js";
import edge from "./cam7-cloudflare.js";
import { createHmac } from "node:crypto";
const e = {
  type: "complete",
  email: "demo@example.org",
  nome: "Ada",
  studio: "Studio",
  area: "agenda",
  id: "a",
  marketing: true,
  proof: "demo",
};
const book = {
  type: "cal",
  email: e.email,
  at: 1,
  status: "booked",
  start: 123,
  uid: "x",
};
function setup(...events) {
  const d = {
    ...blank(),
    usage: { Gmail: Array(10).fill(1), FollowUp: Array(20).fill(1) },
    limits: {},
    auraInbox: events,
    auraEnabled: true,
    calSeen: 1,
  };
  ingestAura(d);
  return d;
}
test("Aura separata, 7 messaggi, nessun invio al solo accesso", () => {
  for (const item of [
    { ...e, type: "start" },
    { ...e, marketing: false },
    { ...e, area: "" },
    { ...e, proof: "" },
  ]) {
    const d = setup(item),
      l = d.leads[0];
    assert(reason(l, d.leads));
    assert(!due(l, d, Date.now()));
  }
  const d = setup(e, e);
  assert.equal(d.leads.length, 1);
  const l = d.leads[0];
  for (const [i, n] of days.entries()) {
    const t = l.aura.completed + n * day;
    assert(!due(l, d, t - 1));
    assert(due(l, d, t));
    assert(mail(l, i).body.includes(calendar));
    l.aura.sent.push(t);
  }
  assert(!due(l, d, Date.now() + 100 * day));
});
test("Cal prima o dopo la compilazione e annullamento senza riattivazione", () => {
  for (const d of [setup(book, e), setup(e, book)]) {
    const l = d.leads[0];
    assert.equal(status(l, d), "Call prenotata");
    assert(!due(l, d, Date.now()));
    d.auraInbox = [{ ...book, status: "cancelled", at: 2 }, book];
    ingestAura(d);
    assert(!l.meeting);
    assert(!due(l, d, Date.now()));
  }
});
test("Gmail simulato, limiti indipendenti, niente doppioni e risposta STOP", async () => {
  const d = setup(e),
    l = d.leads[0];
  let sends = 0,
    reply = false;
  const gmail = async (p) =>
    p === "/send"
      ? { id: ++sends }
      : !reply
        ? {}
        : p.startsWith("?")
          ? { messages: [{ id: "a" }] }
          : { snippet: "STOP" };
  const run = () =>
    processAura(
      d,
      gmail,
      async () => {},
      () => {},
      true,
      (e) => assert.fail(e),
    );
  await run();
  await run();
  assert.equal(sends, 1);
  assert.equal(d.usage.Gmail.length, 10);
  assert.equal(d.usage.FollowUp.length, 20);
  reply = true;
  await run();
  assert.equal(l.permission, "Disiscrizione");
  assert.equal(sends, 1);
});
test("Cal.com HMAC, eventi estranei e richieste anonime", async (t) => {
  const env = {
    CAL_SECRET: "test",
    CAL_EVENT_ID: "5",
    SUPABASE_URL: "https://example.org",
  };
  const raw = JSON.stringify({
    triggerEvent: "BOOKING_CREATED",
    createdAt: new Date(),
    payload: {
      startTime: new Date(),
      attendees: [{ email: e.email }],
      uid: "id",
      eventTypeId: 5,
    },
  });
  const run = (sig, path = "/cal") =>
    edge.fetch(
      new Request("https://example.org" + path, {
        method: "POST",
        body: raw,
        headers: { "x-cal-signature-256": sig },
      }),
      env,
    );
  t.mock.method(global, "fetch", async (u, o) => {
    assert.equal(JSON.parse(o.body).event.email, e.email);
    return new Response();
  });
  assert.equal((await run("bad")).status, 403);
  assert.equal((await run("bad", "/checkup")).status, 403);
  const sig = createHmac("sha256", "test").update(raw).digest("hex");
  assert.equal((await run(sig)).status, 204);
  env.CAL_EVENT_ID = "7";
  assert.equal((await run(sig)).status, 422);
});
test("Supabase Aura, coda protetta e incremento revisione", async () => {
  const { PGlite } = await import("@electric-sql/pglite");
  const { readFileSync } = await import("node:fs");
  const pg = new PGlite();
  try {
    await pg.exec(
      "create role anon;create role authenticated;create table cam(id int,rev int,data jsonb);insert into cam values (1,0,'{}')",
    );
    await pg.exec(readFileSync("cam7.sql", "utf8"));
    const key = (await pg.query("select secret from cam_internal.aura_key"))
      .rows[0].secret;
    await pg.exec("set role anon");
    const add = () =>
      pg.query("select aura_event($1::jsonb)", [JSON.stringify(e)]);
    await assert.rejects(add());
    await assert.rejects(pg.query("select * from cam_internal.aura_key"));
    await pg.query("select set_config('request.headers',$1,false)", [
      JSON.stringify({ "x-aura-key": key }),
    ]);
    await add();
    await pg.exec("reset role");
    const row = (await pg.query("select * from cam")).rows[0];
    assert.equal(row.rev, 1);
    assert.equal(row.data.auraInbox[0].id, e.id);
  } finally {
    await pg.close();
  }
});
