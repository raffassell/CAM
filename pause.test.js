import test from "node:test";
import assert from "node:assert/strict";
import { endOfRomeDay, pauseUntil, makePause, pauseActive, pauseUntilOf } from "./pause.js";
import { reserve } from "./instagram.js";

const rome = (t) => new Date(t).toLocaleString("sv-SE", { timeZone: "Europe/Rome" });

test("pausa per ore: scadenza esatta e stato attiva/scaduta", () => {
  const now = Date.UTC(2026, 11, 24, 15, 0); // 16:00 a Roma
  for (const h of [2, 6, 12, 24]) assert.equal(pauseUntil(h, now), now + h * 3600000);
  assert.equal(pauseUntil(3, now), null);
  assert.equal(pauseUntil("x", now), null);
  const d = { commsPause: makePause(6, now) };
  assert.equal(pauseActive(d, now), true);
  assert.equal(pauseActive(d, now + 6 * 3600000 - 1), true);
  assert.equal(pauseActive(d, now + 6 * 3600000), false);
  assert.equal(pauseUntilOf(d, now), now + 6 * 3600000);
  assert.equal(pauseUntilOf(d, now + 7 * 3600000), null);
  assert.equal(pauseActive({}, now), false);
  assert.equal(pauseActive({ commsPause: null }, now), false);
  assert.equal(pauseActive({ commsPause: { until: "domani" } }, now), false);
});

test("tutto oggi: finisce alle 23:59 Europe/Rome, anche con ora legale", () => {
  // Natale (ora solare): 24 dic 16:00 Roma -> 24 dic 23:59:59 Roma
  const winter = Date.UTC(2026, 11, 24, 15, 0);
  assert.equal(rome(endOfRomeDay(winter)), "2026-12-24 23:59:59");
  assert.equal(rome(pauseUntil("today", winter)), "2026-12-24 23:59:59");
  // Estate (ora legale): 15 lug 10:00 Roma -> 15 lug 23:59:59 Roma
  const summer = Date.UTC(2026, 6, 15, 8, 0);
  assert.equal(rome(endOfRomeDay(summer)), "2026-07-15 23:59:59");
  // Appena dopo mezzanotte a Roma (31 dic 00:30 Roma = 30 dic 23:30 UTC)
  const afterMidnight = Date.UTC(2026, 11, 30, 23, 30);
  assert.equal(rome(endOfRomeDay(afterMidnight)), "2026-12-31 23:59:59");
  const d = { commsPause: makePause("today", winter) };
  assert.equal(pauseActive(d, Date.UTC(2026, 11, 24, 22, 30)), true); // 23:30 Roma
  assert.equal(pauseActive(d, Date.UTC(2026, 11, 24, 23, 30)), false); // 25 dic 00:30 Roma
});

test("pausa attiva blocca la risposta automatica Instagram, senza perdere il lead", () => {
  const now = Date.now();
  const item = { user: "123", key: "k1", at: now, text: "Vorrei info sul check-up", kind: "DM" };
  const env = { IG_SEND: "true" };
  const free = { leads: [] };
  assert.equal(reserve(free, item, env, now).send, true);
  const paused = { leads: [], commsPause: makePause(12, now) };
  const res = reserve(paused, { ...item, key: "k2" }, env, now);
  assert.equal(res.send, false);
  assert.equal(paused.leads.length, 1); // lead registrato comunque
  assert.equal(paused.leads[0].ig.attempt, undefined); // nessun tentativo consumato
  const expired = { leads: [], commsPause: { until: now - 1000, setAt: now - 9000, choice: 2 } };
  assert.equal(reserve(expired, { ...item, key: "k3" }, env, now).send, true);
});
