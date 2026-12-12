import https from "node:https";
import { lookup } from "node:dns/promises";
import ip from "ipaddr.js";
import { load } from "cheerio";
export async function read(site) {
  const u = new URL(site.includes("://") ? site : "https://" + site);
  if (
    u.protocol !== "https:" ||
    u.port ||
    u.username ||
    u.password ||
    ip.isValid(u.hostname.replace(/[\[\]]/g, ""))
  )
    throw Error("URL");
  const { address } = await lookup(u.hostname, { family: 4 });
  if (ip.parse(address).range() !== "unicast" || address === "168.63.129.16")
    throw Error("IP");
  return new Promise((ok, no) => {
    const req = https.get(
      u,
      {
        agent: false,
        family: 4,
        lookup: (_, opts, cb) => cb(null, address, 4),
        signal: AbortSignal.timeout(9000),
      },
      (res) => {
        if (res.statusCode !== 200) {
          res.destroy();
          return no(Error("HTTP"));
        }
        let s = "";
        res.setEncoding("utf8");
        res.on("data", (v) => {
          s += v;
          if (s.length > 1200000) req.destroy(Error("dimensione"));
        });
        res.on("end", () => ok(s));
        res.on("error", no);
      },
    );
    req.on("error", no);
  });
}
export function analyze(html) {
  const $ = load(html);
  const tags = [
    ["Google Analytics / Tag Manager", /googletagmanager|gtag\(/i],
    ["Meta Pixel", /fbq\(|connect.facebook.net/i],
    ["Modulo o contatto", /<form|mailto:|wa.me|tel:/i],
  ];
  const report = tags.map(
    ([k, re]) => k + " — " + (re.test(html) ? "rilevato" : "da verificare"),
  );
  $("style,script,noscript").remove();
  const lines = $("h1,h2,h3,li,p")
    .map((_, el) => $(el).text().replace(/\s+/g, " ").trim())
    .get();
  const extract = (re) =>
    lines
      .filter((s) => re.test(s))
      .slice(0, 6)
      .join(" · ")
      .slice(0, 550) || "nessun indizio";
  return [
    ...report,
    "Servizi e titoli — " +
      $("h1,h2,h3")
        .map((_, e) => $(e).text())
        .get()
        .join(" · ")
        .slice(0, 600),
    "Recensioni — " + extract(/recension|testimon|stell[ae]|review|★/i),
    "Opportunità — " +
      (!tags[2][1].test(html)
        ? "valutare un modulo di contatto"
        : "verificare la misurazione delle conversioni"),
  ].join("\n");
}
export function feed(xml, re) {
  const $ = load(xml, { xml: true });
  return $("item,entry")
    .map((_, e) => {
      const title = $(e).find("title").first().text().slice(0, 240),
        a = $(e).find("link").first(),
        link = a.attr("href") || a.text();
      if (/^https:\/\//i.test(link) && re.test(title)) return { title, link };
    })
    .get();
}
