import { lead, unique } from "./core.js";
import { address, rome } from "./daily.js";

const cities =
  "Milano|Palermo|Roma|Bari|Torino|Bologna|Napoli|Firenze|Cagliari|Genova|Venezia|Ancona|Perugia|Trento|Trieste|Potenza|Campobasso|L’Aquila|Aosta|Catanzaro|Ragusa|Verona|Catania|Brescia|Pescara|Padova|Salerno|Lecce|Modena|Parma|Bergamo|Messina|Reggio Calabria|Bolzano|Siracusa|Pisa|Sassari|Udine|Rimini|Taranto".split(
    "|",
  );
export const defaultsMaps =
  "studio dentistico|medicina estetica|installatore fotovoltaico|infissi e serramenti|ristrutturazioni edili|agenzia immobiliare|centro estetico|concessionaria auto|palestra|studio di commercialisti".split(
    "|",
  );
export function preferences(d) {
  return d.mapPrefs ?? { active: defaultsMaps, off: ["ristorazione"] };
}
const norm = (v) =>
  String(v || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
function excluded(d, r) {
  const labels = norm(
    [r.title, r.categoryName, ...(r.categories || [])].join(" "),
  );
  return preferences(d).off.some((term) =>
    term === "ristorazione"
      ? /ristorant|restaurant|trattori|pizzeri|osteria|ristoraz|fast food|gastronomia/.test(
          labels,
        )
      : labels.includes(norm(term)),
  );
}
export function target(n, sectors = defaultsMaps) {
  if (!sectors.length) return null;
  return {
    city: cities[n % cities.length],
    sector: sectors[(n + Math.floor(n / cities.length)) % sectors.length],
  };
}
export function collect(rows, d, query, manual = false) {
  const results = [];
  for (const r of rows.slice(0, manual ? 50 : 15)) {
    const name = String(r.title || "")
      .trim()
      .slice(0, 150);
    if (
      !name ||
      r.countryCode?.toUpperCase() !== "IT" ||
      r.permanentlyClosed ||
      r.temporarilyClosed ||
      excluded(d, r)
    )
      continue;
    const email = (Array.isArray(r.emails) ? r.emails : [])
      .map(address)
      .find(
        (e) =>
          e &&
          !/^(noreply|no-reply|privacy|dpo|pec)@|@(?:[^@]+\.)?pec\./i.test(e),
      );
    if (
      !manual &&
      (!email ||
        d.leads.some(
          (l) =>
            address(l.email) === email ||
            l.history?.some((h) => address(h.email) === email),
        ))
    )
      continue;
    let site = "";
    try {
      const u = new URL(r.website);
      if (/^https?:$/.test(u.protocol) && !u.username && !u.password)
        site = u.origin;
    } catch {
      /* Il sito è facoltativo. */
    }
    const city = String(r.city || query.city).slice(0, 100);
    results.push({
      name,
      email: email || "",
      site,
      city,
      rating:Number(r.totalScore)||0,reviews:Number(r.reviewsCount)||0,instagram:String(r.instagrams?.[0]||"").slice(0,250),facebook:String(r.facebooks?.[0]||"").slice(0,250),linkedin:String(r.linkedIns?.[0]||"").slice(0,250),
      phone: String(r.phoneUnformatted || r.phone || "").slice(0, 40),
      street: String(r.address || "").slice(0, 250),
      place: String(r.placeId || "").slice(0, 150),
      sector: query.sector,
      source: "Google Maps · Apify",
      notes:
        String(r.city || query.city).slice(0, 100) +
        " · Email pubblica, consenso non acquisito",
    });
  }
  if (manual) {
    const keys = (l) =>
      [
        l.place && "p" + l.place,
        l.email && "e" + norm(l.email),
        l.phone &&
          "t" +
            l.phone.replace(/\D/g, "").replace(/^(0039|39)(?=\d{9,11}$)/, ""),
        "n" + norm(l.name) + "|" + norm(l.city),
      ].filter(Boolean);
    const known = new Set(
      d.leads.flatMap((l) => [
        ...keys(l),
        ...(l.history || [])
          .filter((h) => h.email)
          .map((h) => "e" + norm(h.email)),
      ]),
    );
    const seen = new Set(),
      list = [],
      fresh = [];
    for (const l of results) {
      const ids = keys(l);
      if (ids.some((k) => seen.has(k))) continue;
      ids.forEach((k) => seen.add(k));
      const existing = ids.some((k) => known.has(k));
      if (!existing) fresh.push(lead(l));
      list.push({ ...l, existing });
    }
    d.leads.unshift(...fresh);
    d.lastSearch = { query, list, added: fresh.length };
    return fresh.length;
  }
  const added = unique(results, d.leads).map(lead);
  d.leads.unshift(...added);
  return added.length;
}
export async function maps(d, token, api, save, manual = false) {
  const date = rome(d.run);
  const state = manual ? d.search : (d.maps ??= { index: 0 });
  const sectors = preferences(d).active;
  if (manual) {
    if (!state?.queued && !state?.pending) return;
    state.queued = false;
  }
  if (
    !sectors.length ||
    ((manual || state.pending) && !sectors.includes(state.query.sector))
  ) {
    delete state.pending;
    return (state.message = "Raccolta sospesa · settore disattivato");
  }
  const finish = (msg) => (state.message = msg);
  if (!token) return finish("Configurazione mancante · APIFY_TOKEN");
  const call = (path, body) =>
    api("https://api.apify.com/v2/" + path, {
      headers: {
        Authorization: "Bearer " + token,
        "Content-Type": "application/json",
      },
      ...(body ? { method: "POST", body: JSON.stringify(body) } : {}),
    });
  const id = (v) => {
    if (!/^[a-zA-Z0-9]{5,40}$/.test(v || "")) throw Error("id");
    return v;
  };
  let run;
  if (!state.pending) {
    if (!manual && state.date === date) return;
    const { data: user } = await call("users/me");
    const plan = user?.plan;
    if (
      user?.isPaying !== false ||
      !/^free$/i.test(plan?.id) ||
      plan.monthlyBasePriceUsd !== 0
    )
      return finish("Ricerca sospesa · piano gratuito non verificato");
    const { data: quota } = await call("users/me/limits");
    const used = quota?.current?.monthlyUsageUsd;
    const cap = quota?.limits?.maxMonthlyUsageUsd;
    const credit = plan.monthlyUsageCreditsUsd;
    if (
      ![used, cap, credit].every(Number.isFinite) ||
      used < 0 ||
      Math.min(cap, credit) - used < 0.5
    )
      return finish(
        "Ricerca sospesa · credito gratuito insufficiente o non verificabile",
      );
    const query = manual ? state.query : target(state.index, sectors);
    Object.assign(state, {
      date,
      query,
      message: "Avvio richiesto · esito da verificare su Apify",
    });
    await save(); // Prenota il giorno prima del POST, anche se la risposta si perde.
    run = (
      await call(
        "actors/compass~crawler-google-places/runs?maxTotalChargeUsd=0.50&timeout=300&waitForFinish=15",
        {
          searchStringsArray: [query.sector],
          locationQuery: query.city + ", Italia",
          language: "it",
          maxCrawledPlacesPerSearch: manual ? 50 : 15,
          scrapeContacts: true,
          maxImages: 0,
          maxReviews: 0,
          maximumLeadsEnrichmentRecords: 0,
        },
      )
    ).data;
    state.pending = id(run.id);
    await save();
  } else {
    run = (await call("actor-runs/" + id(state.pending))).data;
  }
  if (["READY", "RUNNING", "TIMING-OUT", "ABORTING"].includes(run.status))
    return finish("Ricerca in corso · recupero alla prossima esecuzione");
  if (run.status !== "SUCCEEDED") {
    delete state.pending;
    return finish("Ricerca non completata · verifica Apify");
  }
  const rows = await call(
    "datasets/" +
      id(run.defaultDatasetId) +
      "/items?limit=" +
      (manual ? 50 : 15) +
      "&clean=true&fields=phone,phoneUnformatted,address,placeId,title,emails,website,city,countryCode,categoryName,categories,permanentlyClosed,temporarilyClosed",
  );
  const added = collect(rows, d, state.query, manual);
  delete state.pending;
  if (manual) return finish(added + " nuove attività importate");
  state.index++;
  return finish(
    rows.length + " schede esaminate · " + added + " nuove attività con email",
  );
}
