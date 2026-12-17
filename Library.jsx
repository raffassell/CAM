import React, { useState } from "react";
import {
  Star,
  Search,
  Plus,
  Download,
  ArrowUpRight,
  Bookmark,
  ChartColumn,
} from "lucide-react";
import { lead } from "./core.js";
import { adId, link, groups, csvAds, params } from "./library.js";
import "./library.css";
const def = {
  term: "",
  country: "IT",
  status: "ACTIVE",
  platform: "",
  media: "",
  from: "",
  to: "",
  page: false,
};
const date = (t) =>
  new Date(t).toLocaleString("it-IT", {
    dateStyle: "short",
    timeStyle: "short",
  });
function download(list) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([csvAds(list)], { type: "text/csv;charset=utf-8" }),
  );
  a.download = "CAM-inserzioni.csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
export default function Library({ data, save, db, busy, page, go }) {
  const ads = data.ads || {},
    saved = ads.saved || [],
    last = ads.latest,
    j = ads.job;
  const [q, Q] = useState(last?.query || def),
    [edit, E] = useState(null),
    [filter, F] = useState(""),
    [folder, D] = useState(""),
    [fav, V] = useState(false),
    [chosen, C] = useState([]),
    [err, R] = useState("");
  const search = page === 14,
    compare = page === 16;
  const list = (search ? last?.rows || [] : saved).filter(
    (a) =>
      (!folder || a.folder === folder) &&
      (!fav || a.star) &&
      [a.name, a.title, a.body, a.tags, a.cta, a.notes, a.platform, a.folder]
        .join(" ")
        .toLowerCase()
        .includes(filter.trim().toLowerCase()),
  );
  // ISO dates sort chronologically. Filter created a copy, so saved order stays intact.
  const startKey = (ad) => /^\d{4}-\d{2}-\d{2}$/.test(ad.start) ? ad.start : "~";
  list.sort((a, b) => startKey(a) < startKey(b) ? -1 : startKey(a) > startKey(b) ? 1 : 0);
  const grouped = groups(list),
    pending = ["queued", "running"].includes(j?.state);
  const persist = (patch, msg) => save({ ads: { ...ads, ...patch } }, msg);
  const enqueue = (job) =>
    persist(
      {
        job: {
          ...job,
          id: crypto.randomUUID(),
          at: Date.now(),
          state: "queued",
        },
      },
      "Richiesta in coda",
    );
  const patch = (a, k, v) => ({ ...a, [k]: v });
  const field = (k, title, values) => (
    <label>
      {title}
      {values ? (
        <select value={q[k]} onChange={(e) => Q(patch(q, k, e.target.value))}>
          {Object.entries(values).map(([v, n]) => (
            <option key={v} value={v}>
              {n}
            </option>
          ))}
        </select>
      ) : (
        <input
          type="date"
          value={q[k]}
          onChange={(e) => Q(patch(q, k, e.target.value))}
        />
