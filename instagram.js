// Worker Cloudflare autonomo. Nessuna credenziale nel codice.
const day = 86400000;
const digits = (v) => typeof v === "string" && /^\d{1,32}$/.test(v);
const enc = new TextEncoder();
export async function signed(raw, secret, header) {
  if (!secret || !/^sha256=[a-f0-9]{64}$/.test(header || "")) return false;
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["verify"],
  );
  return crypto.subtle.verify(
    "HMAC",
    key,
    Uint8Array.from(header.slice(7).match(/../g), (v) => parseInt(v, 16)),
    enc.encode(raw),
  );
}
export function events(body, id) {
  const out = [];
  if (body.object !== "instagram") return out;
  for (const entry of body.entry || []) {
    if (entry.id !== id) continue;
    for (const m of entry.messaging || []) {
      const v = m.message;
      if (
        m.recipient?.id !== id ||
        !v?.mid ||
        v.is_echo ||
        v.is_deleted ||
        !v.text
      )
        continue;
      out.push({
        user: m.sender?.id,
        key: v.mid,
        at: Number(m.timestamp),
        text: v.text,
        kind: v.reply_to?.story ? "Storia" : "DM",
      });
    }
    for (const c of entry.changes || []) {
      const v = c.value;
      if (
        c.field !== "comments" ||
        !digits(v?.id) ||
        !v.text ||
        v.parent_id ||
        v.media?.media_product_type === "LIVE"
      )
        continue;
      out.push({
        user: v.from?.id,
        key: v.id,
        at: Number(entry.time) * (entry.time < 1e12 ? 1000 : 1),
        text: v.text,
        kind: "Commento",
        name: v.from?.username,
      });
    }
  }
  return out.filter(
    (x) =>
      digits(x.user) &&
      x.user !== id &&
      typeof x.text === "string" &&
      typeof x.key === "string",
  );
}
const stop =
  /\b(stop|basta|annulla|cancella(?:mi)?|non scrivere|non contattarmi|non mi interessa|disiscrivimi)\b/i;
const ask =
  /\b(check[ -]?up|info|informazioni|crescita|call|prenotare|consulenza)\b/i;
export async function decide(env, text) {
  const words =
    text
      .toLowerCase()
      .match(
        /\b(call|prenotare|consulenza|checkup|info|agenda|margini|crescita|costi|budget|clienti|pazienti|fatturato|preventivo)\b/g,
      ) || [];
  const fallback = /call|prenotare|consulenza/i.test(text)
    ? "Call"
    : ask.test(text)
      ? "Check-up"
      : "Da leggere";
  if (!env.GEMINI_KEY || !env.MODEL || !words.length) return fallback;
  try {
    const res = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/models/" +
        encodeURIComponent(env.MODEL) +
        ":generateContent",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": env.GEMINI_KEY,
        },
        body: JSON.stringify({
          contents: [
            {
              parts: [
                {
                  text:
                    "Classifica l’intento commerciale con una sola parola tra Call, Check-up, Preventivo, Altro. Parole chiave " +
                    words.slice(0, 12).join(" "),
                },
              ],
            },
          ],
        }),
        signal: AbortSignal.timeout(4000),
      },
    );
    const tag = (await res.json()).candidates[0].content.parts[0].text.trim();
    if (["Call", "Check-up", "Preventivo", "Altro"].includes(tag))
      return tag + " · Gemini";
  } catch {}
  return fallback;
}
async function update(env, fn) {
  const endpoint = env.SUPABASE_URL + "/rest/v1/cam?id=eq.1&select=rev,data";
  const headers = {
    apikey: env.SUPABASE_SECRET,
    "Content-Type": "application/json",
    Prefer: "return=representation",
  };
  if (!headers.apikey.startsWith("sb_secret_"))
    headers.Authorization = "Bearer " + headers.apikey;
  for (let i = 0; i < 4; i++) {
    const r = await fetch(endpoint, { headers, redirect: "error" });
    if (!r.ok) throw Error("lettura");
    const [{ rev, data }] = await r.json();
    const result = fn(data);
    if (result === undefined) return;
    const w = await fetch(
      endpoint.replace("rev,data", "rev") + "&rev=eq." + rev,
      {
        headers,
        redirect: "error",
        method: "PATCH",
        body: JSON.stringify({ data, rev: rev + 1 }),
      },
    );
    if (!w.ok) throw Error("scrittura");
    if ((await w.json()).length) return result;
  }
  throw Error("conflitto");
}
export function reserve(d, x, env, now = Date.now()) {
  let l = d.leads.find((v) => v.ig?.user === x.user);
  if (l?.ig.keys.includes(x.key)) return;
  if (!l) {
    l = {
      name: x.name ? "@" + x.name : "Instagram · " + x.user.slice(-6),
      id: crypto.randomUUID(),
      stage: 0,
      email: "",
      site: "",
      phone: "",
      sector: "",
      notes: "",
      source: "Instagram",
      created: now,
      variant: "A",
      hold: true,
      ig: { user: x.user, keys: [], history: [] },
    };
    d.leads.unshift(l);
  }
  const ig = l.ig;
  ig.keys = [x.key, ...ig.keys].slice(0, 60);
  ig.history = [
    { at: x.at, kind: x.kind, text: x.text.slice(0, 600) },
    ...ig.history,
  ].slice(0, 20);
  d.igLast = now;
  if (stop.test(x.text)) ig.stop = true;
  const age = now - x.at;
  const today = (t) =>
    new Date(t).toLocaleDateString("sv-SE", { timeZone: "Europe/Rome" });
  const used = d.leads.filter(
    (a) => a.ig?.attempt && today(a.ig.attempt) === today(now),
  ).length;
  const blocked =
    ig.stop ||
    l.booking ||
    l.meeting ||
    ig.attempt ||
    l.stage >= 2 ||
    ig.manual;
  const paused = Number.isFinite(d.commsPause?.until) && d.commsPause.until > now;
  const send =
    !paused &&
    !blocked &&
    env.IG_SEND === "true" &&
    used < 5 &&
    age >= 0 &&
    age < day - 60000 &&
    ask.test(x.text) &&
    !/\b(no|non|mai)\b/i.test(x.text);
  if (send) {
    ig.attempt = now;
    ig.status = "Invio da verificare";
    ig.ticket = x.key;
  }
  return { send, blocked: !!blocked };
}
async function handle(x, env) {
  const state = await update(env, (d) => reserve(d, x, env));
  if (!state || state.blocked) return;
  const tag = await decide(env, x.text);
  if (!state.send) {
    await update(env, (d) => {
      const l = d.leads.find((l) => l.ig?.user === x.user);
      if (l) {
        l.ig.tag = tag;
        return true;
      }
    });
    return;
  }
  const text =
    "Ciao! Sono Claudia di Aura Revenue Partners. Grazie per averci scritto! Puoi iniziare dal Check-Up gratuito su https://aura-revenue-partners.pages.dev/ oppure prenotare qui una call di 30 minuti per parlare dei tuoi obiettivi https://cal.com/aura-consulting-meet/30min";
  const ready = await update(env, (d) => {
    const l = d.leads.find((v) => v.ig?.user === x.user);
    if (
      !l ||
      l.ig.stop ||
      l.ig.manual ||
      l.meeting ||
      l.booking ||
      l.ig.ticket !== x.key
    )
      return;
    l.ig.tag = tag;
    return true;
  });
  if (!ready) return;
  let status = "Esito incerto · verifica Instagram";
  try {
    const r = await fetch(
      "https://graph.instagram.com/" +
        env.GRAPH_VERSION +
        "/" +
        env.IG_ID +
        "/messages",
      {
        method: "POST",
        redirect: "error",
        headers: {
          Authorization: "Bearer " + env.IG_TOKEN,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          recipient:
            x.kind === "Commento" ? { comment_id: x.key } : { id: x.user },
          message: { text },
        }),
        signal: AbortSignal.timeout(8000),
      },
    );
    if (!r.ok) status = "Errore Meta " + r.status;
    else if ((await r.json()).message_id) status = "Inviato";
  } catch {}
  await update(env, (d) => {
    const l = d.leads.find((v) => v.ig?.user === x.user);
    if (!l) return;
    l.ig.status = status;
    if (status === "Inviato") {
      l.ig.history.unshift({ kind: "Aura", at: Date.now(), text });
      l.stage = Math.max(l.stage, 2);
    }
    return true;
  });
}
export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url),
      q = url.searchParams;
    if (url.pathname !== "/instagram")
      return new Response(null, { status: 404 });
    if (
      req.method === "GET" &&
      env.VERIFY_TOKEN &&
      q.get("hub.mode") === "subscribe" &&
      q.get("hub.verify_token") === env.VERIFY_TOKEN
    )
      return new Response(q.get("hub.challenge"));
    if (req.method !== "POST") return new Response(null, { status: 403 });
    const raw = await req.text();
    if (
      !(await signed(
        raw,
        env.APP_SECRET,
        req.headers.get("x-hub-signature-256"),
      ))
    )
      return new Response(null, { status: 403 });
    if (
      !digits(env.IG_ID) ||
      !env.SUPABASE_SECRET ||
      !/^https:\/\/[a-z0-9]+\.supabase\.co$/.test(env.SUPABASE_URL) ||
      (env.IG_SEND === "true" &&
        (!env.IG_TOKEN || !/^v\d+\.0$/.test(env.GRAPH_VERSION)))
    )
      return new Response(null, { status: 503 });
    try {
      const list = events(JSON.parse(raw), env.IG_ID);
      list.sort(
        (a, b) => Number(stop.test(b.text)) - Number(stop.test(a.text)),
      );
      for (const x of list) await handle(x, env);
      return new Response("OK");
    } catch {
      return new Response(null, { status: 503 });
    }
  },
};
