import { load } from "cheerio";
import { read } from "./public.js";
import { score } from "./core.js";
export function inspect(html) {
  const $ = load(html);
  const href = $("a[href]")
    .map((_, a) => $(a).attr("href"))
    .get();
  return {
    Viewport: !!$("meta[name=viewport]").length,
    Modulo: !!$("form").length,
    WhatsApp: href.some((x) => /wa.me\/|whatsapp.com/i.test(x)),
    Prenotazione: href.some((x) =>
      /prenota|booking|cal\.com|calendly/i.test(x),
    ),
    CTA: /prenota|chiama|contatta|richiedi|acquista/i.test(
      $("button,a").text(),
    ),
    "Meta Pixel": /fbq\(|fbevents.js/i.test(html),
    Analytics: /gtag\(|google-analytics.com/i.test(html),
  };
}
const badFirst = new Set([
  "sharer", "sharer.php", "share", "share.php", "plugins", "login",
  "dialog", "groups", "events", "watch", "marketplace", "help",
  "business", "ads", "gaming", "reel", "reels", "p", "explore",
  "accounts", "about", "developer", "legal", "privacy", "terms",
  "feed", "jobs", "signup", "sharing", "sharearticle", "checkpoint",
  "recover", "settings", "notifications", "messages", "search",
]);
export function profiles(html) {
  const $ = load(html),
    out = {};
  for (const raw of $("a[href]")
    .map((_, a) => $(a).attr("href"))
    .get()) {
    let u;
    try {
      u = new URL(raw, "https://example.org");
    } catch {
      continue;
    }
    if (!/^https?:$/.test(u.protocol) || u.username || u.password) continue;
    const host = u.hostname.toLowerCase().replace(/^(www|m|it-it|it)\./, ""),
      parts = u.pathname.split("/").filter(Boolean),
      first = (parts[0] || "").toLowerCase();
    if (badFirst.has(first)) continue;
    if (host === "facebook.com" && !out.facebook) {
      if (first === "profile.php") {
        const id = u.searchParams.get("id");
        if (/^\d{5,}$/.test(id || ""))
          out.facebook = "https://www.facebook.com/profile.php?id=" + id;
      } else if (first === "pages" && parts[1] && parts[2]) {
        out.facebook =
          "https://www.facebook.com/pages/" + parts[1] + "/" + parts[2];
      } else if (/^[a-z0-9.]{3,}$/i.test(parts[0] || "")) {
        out.facebook = "https://www.facebook.com/" + parts[0];
      }
    } else if (host === "linkedin.com" && !out.linkedin) {
      if (["company", "in", "school"].includes(first) && parts[1])
        out.linkedin =
          "https://www.linkedin.com/" + first + "/" + parts[1];
    } else if (host === "instagram.com" && !out.instagram) {
      if (/^[a-z0-9._]{2,30}$/i.test(parts[0] || "") && !parts[1])
        out.instagram = "https://www.instagram.com/" + parts[0];
    }
  }
  return out;
}
export async function scan(d, get = read, api = fetch) {
  const list = d.leads
    .filter(
      (l) =>
        l.site &&
        (l.scanRequest || (d.autoScan && !l.scan && !l.hold && l.stage < 2)),
    )
    .sort(
      (a, b) =>
        Number(!!b.scanRequest) - Number(!!a.scanRequest) ||
        score(b) - score(a),
    )
    .slice(0, 2);
  for (const l of list) {
    l.scanRequest = false;
    try {
      const u = new URL(
        /^https?:\/\//i.test(l.site) ? l.site : "https://" + l.site,
      );
      if (
        u.username ||
        u.password ||
        u.port ||
        /(^|\.)(instagram|facebook|linkedin)\.com$/i.test(u.hostname)
      )
        throw Error();
      const site = "https://" + u.hostname;
      const html = await get(site),
        flags = inspect(html),
        found = profiles(html);
      for (const net of ["facebook", "linkedin", "instagram"])
        if (!l[net] && found[net]) l[net] = found[net];
      l.scan = { at: Date.now(), site, flags };
      try {
        const r = await api(
          "https://www.googleapis.com/pagespeedonline/v5/runPagespeed?strategy=mobile&url=" +
            encodeURIComponent(site),
          { signal: AbortSignal.timeout(35000) },
        );
        if (r.ok) {
          const v = (await r.json()).lighthouseResult?.categories?.performance
            ?.score;
          if (Number.isFinite(v)) l.scan.speed = Math.round(v * 100);
        }
      } catch {}
    } catch {
      l.scan = { at: Date.now(), error: true };
    }
  }
}
