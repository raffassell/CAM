import test from "node:test";
import assert from "node:assert/strict";
import { lead, drafts, consent, day } from "./core.js";
test("worker con HTTP locale simulato, invio autorizzato e stop prima del follow-up", async () => {
  const original = global.fetch;
  const make = (email) => {
    const l = lead({ name: "Demo", email });
    return { ...consent(l, "Consenso", "prova"), ...drafts(l), active: true };
  };
  const row = {
    rev: 0,
    data: {
      log: [],
      requests: [],
      leads: [
        make("a@example.org"),
        { ...make("b@example.org"), permission: null },
        { ...make("c@example.org"), sent: Date.now() - day * 6 },
      ],
    },
  };
  let sends = 0;
  Object.assign(process.env, {
    SUPABASE_URL: "https://demo.example",
    SUPABASE_SECRET: "test",
    REFRESH: "test",
    SEND: "true",
    SIGNATURE: "Firma",
    FEEDS: "",
  });
  global.fetch = async (url, options = {}) => {
    const u = String(url);
    if (u.includes("demo.example")) {
      if (options.body) Object.assign(row, JSON.parse(options.body));
      return Response.json(row);
    }
    if (u.includes("oauth2")) return Response.json({ access_token: "test" });
    if (u.endsWith("/send")) {
      assert(row.data.leads[0].pending);
      sends++;
      return Response.json({ id: "m" });
    }
    if (u.includes("messages?"))
      return Response.json({ messages: [{ id: "m" }] });
    return Response.json({ snippet: "STOP" });
  };
  try {
    await import("./worker.js");
    assert.equal(sends, 1);
    assert(row.data.leads[0].sent);
    assert.equal(row.data.leads[2].permission, "Disiscrizione");
  } finally {
    global.fetch = original;
  }
});
