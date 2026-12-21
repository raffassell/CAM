import test from "node:test";
import assert from "node:assert/strict";
import { age, stats, link } from "./revenue.js";
import { score } from "./core.js";
import { scan } from "./check91.js";
test("durata con fine, senza data e fine futura", () => {
  assert.equal(age({ start: "2025-01-01", end: "2025-01-31" }), 30);
  assert.equal(age({}), null);
  assert.equal(
    age({ start: "2025-01-01", end: "2028-01-01" }, Date.parse("2025-01-02")),
    1,
  );
});
test("profili e fatturato", () => {
  assert.equal(link("linkedin", "https://linkedin.com.example.com/a"), "");
  const t = Date.parse("2025-01-01T23:30Z");
  const x = stats(
    [
      {
        sent: t,
        stage: 4,
        valueAt: t,
        amount: 450,
        followOne: t,
        replyAt: t,
        classification: "Interesse",
      },
    ],
    "2025-01-02",
    "2025-01-02",
  );
  assert.equal(x["Fatturato €"], 450);
  assert.equal(x.Positive, 1);
  assert.equal(x["Follow-up"], 1);
});
test("due siti, solo dominio pubblico e punteggio", async () => {
  const leads = [1, 2, 3].map(() => ({
    site: "https://example.org/a?k=x",
    scanRequest: true,
  }));
  await scan(
    { leads },
    async (u) => {
      assert.equal(u, "https://example.org");
      return "<form></form>";
    },
    async () =>
      Response.json({
        lighthouseResult: { categories: { performance: { score: 0.4 } } },
      }),
  );
  assert.equal(leads[0].scan.speed, 40);
  assert.ok(leads[0].scan.flags.Modulo);
  assert.equal(leads[2].scan, undefined);
  assert.ok(score(leads[0]) > score(leads[2]));
});
import { profiles } from "./check91.js";
test("profili social dal sito, link da escludere", () => {
  const html = `<a href="https://www.facebook.com/sharer/sharer.php?u=x">share</a>
    <a href="https://www.facebook.com/clinicasorriso/?ref=hl">fb</a>
    <a href="https://www.linkedin.com/shareArticle?url=x">share</a>
    <a href="https://it.linkedin.com/company/clinica-sorriso">li</a>
    <a href="https://www.instagram.com/p/ABC123/">post</a>
    <a href="https://www.instagram.com/clinicasorriso/">ig</a>`;
  assert.deepEqual(profiles(html), {
    facebook: "https://www.facebook.com/clinicasorriso",
    linkedin: "https://www.linkedin.com/company/clinica-sorriso",
    instagram: "https://www.instagram.com/clinicasorriso",
  });
  assert.deepEqual(
    profiles('<a href="https://www.facebook.com/profile.php?id=123456789">fb</a>'),
    { facebook: "https://www.facebook.com/profile.php?id=123456789" },
  );
});
test("scan compila profili solo se vuoti", async () => {
  const leads = [
    { site: "https://example.org", scanRequest: true, facebook: "https://www.facebook.com/gia" },
  ];
  await scan(
    { leads },
    async () =>
      '<a href="https://www.facebook.com/nuova">fb</a><a href="https://www.linkedin.com/company/nuova">li</a>',
    async () => Response.json({}),
  );
  assert.equal(leads[0].facebook, "https://www.facebook.com/gia");
  assert.equal(leads[0].linkedin, "https://www.linkedin.com/company/nuova");
});
