import test from "node:test";
import assert from "node:assert/strict";
import { maps, target, collect } from "./maps.js";
test("pausa totale senza consumo", async () => {
  const d = { mapPrefs: { active: [], off: [] } };
  assert.match(await maps(d, "mock", assert.fail, assert.fail), /sospesa/);
});
test("settori personalizzati e filtro ristorazione reversibile", () => {
  const d = {
    leads: [],
    mapPrefs: { active: ["ristorazione"], off: ["hotel"] },
  };
  const q = target(40, d.mapPrefs.active);
  assert.equal(q.sector, "ristorazione");
  assert.equal(
    collect(
      ["Hotel", "Pizzeria"].map((title) => ({ title, countryCode: "IT" })),
      d,
      q,
      true,
    ),
    1,
  );
  assert.equal(d.leads[0].name, "Pizzeria");
});
test("ricerca manuale, massimo 50 e deduplica", async () => {
  const d = {
    leads: [],
    run: Date.now(),
    search: { queued: true, query: target(0) },
  };
  let calls = 0;
  async function api(u, o) {
    if (u.endsWith("/me"))
      return {
        data: {
          isPaying: false,
          plan: {
            id: "Free",
            monthlyBasePriceUsd: 0,
            monthlyUsageCreditsUsd: 5,
          },
        },
      };
    if (u.endsWith("/limits"))
      return {
        data: {
          current: { monthlyUsageUsd: 1 },
          limits: { maxMonthlyUsageUsd: 5 },
        },
      };
    if (o.method) {
      calls++;
      assert.equal(JSON.parse(o.body).maxCrawledPlacesPerSearch, 50);
      return {
        data: {
          id: "abc123",
          status: "SUCCEEDED",
          defaultDatasetId: "dataset123",
        },
      };
    }
    return Array.from({ length: 60 }, (_, i) => ({
      title: "Studio " + i,
      countryCode: "IT",
    }));
  }
  for (let i = 0; i < 2; i++) await maps(d, "mock", api, async () => {}, true);
  assert.equal(calls, 1);
  assert.equal(d.leads.length, 50);
  assert.equal(
    collect([{ title: "Studio 0", countryCode: "IT" }], d, target(0), true),
    0,
  );
});
