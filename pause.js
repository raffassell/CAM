// Pausa comunicazioni: stato condiviso frontend/worker nel JSON Supabase.
// d.commsPause = { until: epoch ms, setAt: epoch ms, choice: "today"|ore } oppure null.
const hour = 3600000;

function romeParts(t) {
  const p = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Rome",
    year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23",
  }).formatToParts(new Date(t));
  const v = {};
  for (const x of p) v[x.type] = +x.value;
  return v;
}
// Epoch ms corrispondente a una data/ora di parete Europe/Rome.
export function romeWallToUtc(y, m, d, hh = 0, mm = 0) {
  let guess = Date.UTC(y, m - 1, d, hh, mm);
  for (let i = 0; i < 3; i++) {
    const p = romeParts(guess);
    const wallAsUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
    const diff = Date.UTC(y, m - 1, d, hh, mm) - wallAsUtc;
    if (!diff) break;
    guess += diff;
  }
  return guess;
}
// Fine della giornata Europe/Rome contenente t (23:59:59.999 ora italiana).
export function endOfRomeDay(t = Date.now()) {
  const p = romeParts(t);
  return romeWallToUtc(p.year, p.month, p.day + 1) - 1;
}
export const pauseChoices = [
  { id: "today", label: "Tutto oggi", hint: "Fino alle 23:59 (ora italiana)" },
  { id: 2, label: "2 ore" },
  { id: 6, label: "6 ore" },
  { id: 12, label: "12 ore" },
  { id: 24, label: "24 ore" },
];
export function pauseUntil(choice, now = Date.now()) {
  if (choice === "today") return endOfRomeDay(now);
  const h = Number(choice);
  if (![2, 6, 12, 24].includes(h)) return null;
  return now + h * hour;
}
export function makePause(choice, now = Date.now()) {
  const until = pauseUntil(choice, now);
  return until ? { until, setAt: now, choice } : null;
}
export function pauseActive(d, now = Date.now()) {
  const until = d?.commsPause?.until;
  return Number.isFinite(until) && until > now;
}
export function pauseUntilOf(d, now = Date.now()) {
  return pauseActive(d, now) ? d.commsPause.until : null;
}
export const fmtPauseEnd = (until) =>
  new Date(until).toLocaleString("it-IT", {
    timeZone: "Europe/Rome",
    weekday: "short", day: "numeric", month: "short",
    hour: "2-digit", minute: "2-digit",
  });
