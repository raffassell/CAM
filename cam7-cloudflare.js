// Worker Cloudflare separato. Nessuna credenziale nel codice.
const enc = new TextEncoder();
const clean = (v) =>
  typeof v === "string"
    ? v
        .trim()
        .replace(/[\x00-\x1f]/g, " ")
        .slice(0, 200)
    : "";
export default {
  async fetch(req, env) {
    const path = new URL(req.url).pathname;
    const fail = (status) => new Response(null, { status });
    if (req.method !== "POST") return fail(405);
    const raw = await req.text();
    if (raw.length > 150000) return fail(413);
    if (path === "/cal") {
      const sig = req.headers.get("x-cal-signature-256");
      if (!env.CAL_SECRET || !/^[a-f0-9]{64}$/i.test(sig || ""))
        return fail(403);
      const key = await crypto.subtle.importKey(
        "raw",
        enc.encode(env.CAL_SECRET),
        { name: "HMAC", hash: "SHA-256" },
        false,
        ["verify"],
      );
      if (
        !(await crypto.subtle.verify(
          "HMAC",
          key,
          Uint8Array.from(sig.match(/../g), (s) => parseInt(s, 16)),
          enc.encode(raw),
        ))
      )
        return fail(403);
    } else if (
      path !== "/checkup" ||
      !env.FORM_SECRET ||
      req.headers.get("Authorization") !== "Bearer " + env.FORM_SECRET
    )
      return fail(403);
    let x;
    try {
      x = JSON.parse(raw);
    } catch {
      return fail(400);
    }
    if (!x) return fail(400);
    let event;
    if (path === "/cal") {
      const p = x.payload;
      if (
        ![
          "BOOKING_CREATED",
          "BOOKING_RESCHEDULED",
          "BOOKING_CANCELLED",
        ].includes(x.triggerEvent)
      )
        return fail(204);
      if (!env.CAL_EVENT_ID || String(p?.eventTypeId) !== env.CAL_EVENT_ID)
        return fail(422);
      event = {
        type: "cal",
        email: clean(p.attendees?.[0]?.email),
        nome: clean(p.attendees?.[0]?.name),
        uid: clean(p.uid),
        at: Date.parse(x.createdAt),
        start: Date.parse(p.startTime),
        status: x.triggerEvent === "BOOKING_CANCELLED" ? "cancelled" : "booked",
      };
      if (!event.at || !event.start || !event.uid) return fail(422);
    } else {
      if (!clean(x.id) || !["start", "complete"].includes(x.type))
        return fail(422);
      if (
        x.type === "complete" &&
        !["agenda", "presenze", "piani", "margini"].includes(x.area)
      )
        return fail(422);
      event = {
        type: x.type,
        id: clean(x.id),
        email: clean(x.email),
        nome: clean(x.nome),
        studio: clean(x.studio),
        telefono: clean(x.telefono),
        sector: clean(x.sector),
        area: x.area,
        score: Number.isFinite(x.score) ? x.score : null,
        marketing: x.marketing === true,
        proof: clean(x.proof),
        stop: x.stop === true,
      };
    }
    if (!/^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(event.email))
      return fail(422);
    const r = await fetch(env.SUPABASE_URL + "/rest/v1/rpc/aura_event", {
      method: "POST",
      headers: {
        apikey: env.PUBLIC_KEY,
        "x-aura-key": env.AURA_KEY,
        "content-type": "application/json",
      },
      body: JSON.stringify({ event }),
    });
    return fail(r.ok ? 204 : 503);
  },
};
