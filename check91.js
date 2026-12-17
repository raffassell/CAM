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
      const flags = inspect(await get(site));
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
