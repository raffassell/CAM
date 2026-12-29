import Revenue,{Brief,ChannelQueue} from "./Revenue.jsx";
import {socialQueue,socialDue} from "./social.js";import "./rev.css";
import Library from "./Library.jsx";
import Social from "./Social.jsx";
import Finder from "./Finder.jsx";
import Aura from "./Aura.jsx";
import {writtenBatch} from "./daily.js";
import Daily from "./Daily.jsx";
import Pause, { PauseBanner } from "./Pause.jsx";
import React, { useState as state, useEffect } from "react";
import { createRoot } from "react-dom/client";
import { createClient } from "@supabase/supabase-js";
import {
  MessageCircle, Camera, BookOpen, Bookmark, ChartColumn,
  LayoutDashboard,
  Users,
  Columns3,
  CalendarDays,
  Inbox,
  Radio,
  ShieldCheck,
  Activity,
  FlaskConical,
  Send,
  Search,
  Plus,
  Upload,
  ChevronRight,
  Menu,
  X,
  LogOut,
  UserRoundCheck,
  Target,
  ArrowUpRight,
  Layers,
  PanelLeft,
  Trash2,
  PauseCircle,
  BriefcaseBusiness,
  ThumbsUp,
} from "lucide-react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import {
  blank,
  day,
  lead,
  stages,
  csv,
  unique,
  score,
  drafts,
  allowed,
  consent,
  valid,
  consentRisk,
  removeLeads,
  restoreLeads,
} from "./core";
import "@fontsource-variable/inter";
import "./style.css";
const url = import.meta.env.VITE_SUPABASE_URL,
  key = import.meta.env.VITE_SUPABASE_KEY;
const db =
  url && key
    ? createClient(url, key, { auth: { persistSession: false } })
    : null;
const colors = [
  "#68a7ff",
  "#ad91ff",
  "#ffba70",
  "#56d5e8",
  "#39dfac",
  "#ff8394",
];
const pages = [
  "Dashboard",
  "Database lead",
  "Pipeline",
  "Appuntamenti",
  "Richieste pubbliche",
  "Sequenze email",
  "Risposte",
  "Test A/B",
  "Consensi",
  "Automazioni",
  "Aura Check-Up™",
  "Cerca attività",
  "WhatsApp", "Instagram", "Meta Ads Library", "Swipe File", "Confronto", "Priorità e ricavi", "Pausa comunicazioni", "LinkedIn", "Facebook",
];
const icons = [
  LayoutDashboard,
  Users,
  Columns3,
  CalendarDays,
  Radio,
  Send,
  Inbox,
  FlaskConical,
  ShieldCheck,
  Activity,
  Target,
  Search, MessageCircle, Camera, BookOpen, Bookmark, ChartColumn, Target, PauseCircle, BriefcaseBusiness, ThumbsUp,
];
const date = (t) =>
  new Date(t).toLocaleDateString("it-IT", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
const when = (t) =>
  new Date(t).toLocaleString("it-IT", {
    dateStyle: "short",
    timeStyle: "short",
  });
function demo() {
  const names = [
    "Studio Aurora",
    "VerdeVivo",
    "Forma Lab",
    "Hotel Riviera",
    "Nova Tech",
    "Casa Lume",
    "Arco Studio",
    "Sole Market",
    "Dental Plus",
    "Linea Blu",
  ];
  const sectors = [
    "Odontoiatria",
    "Giardinaggio",
    "Fitness",
    "Turismo",
    "Tecnologia",
    "Arredamento",
    "Architettura",
    "Retail",
    "Sanità",
    "Design",
  ];
  const counts = [
    10, 13, 9, 7, 10, 8, 6, 9, 11, 7, 5, 7, 5, 6, 8, 9, 6, 4, 5, 7, 5, 3, 6, 7,
    5, 3, 4, 5, 2, 4,
  ];
  return {
    ...blank(),
    leads: Array.from({ length: 284 }, (_, i) => {
      let age = 0,
        k = i;
      while (k >= (counts[age] || 5)) {
        k -= counts[age] || 5;
        age++;
      }
      const t = new Date();
      t.setDate(t.getDate() - age);
      t.setHours(0, 0, 0, 0);
      const j = i % 10,
        stage = [
          1, 0, 3, 2, 1, 4, 0, 0, 2, 0, 3, 1, 0, 2, 1, 0, 2, 1, 4, 0, 3, 0, 0,
          1,
        ][i % 24];
      return lead({
        name: names[j] + (i >= 10 ? " " + Math.floor(i / 10) : ""),
        sector: sectors[j],
        stage,
        email: "info@azienda" + i + ".example",
        site: "azienda" + i + ".example",
        phone: i % 3 === 1 ? "" : "+0000" + i,
        notes: i % 2 ? "" : "Valutare campagne locali",
        reply: stage >= 3 ? "Vorrei approfondire la proposta." : "",
        sent: stage >= 2 ? +t : null,
        meeting: i === 2 ? Date.now() + day : null,
        created: +t,
        ...(i < 14 ? {
          linkedin: "https://www.linkedin.com/company/azienda" + i,
          facebook: "https://www.facebook.com/azienda" + i,
          social91: {
            linkedin: i % 5 === 3 ? { status: "Richiesta inviata", at: Date.now() - 6 * day, history: [] }
              : i % 5 === 4 ? { status: "Risposto", at: Date.now() - 2 * day, history: [] }
              : { status: "Da contattare", at: null, history: [] },
            facebook: i % 4 === 2 ? { status: "Messaggio inviato", at: Date.now() - 5 * day, history: [] }
              : i % 4 === 3 ? { status: "Risposto", at: Date.now() - day, history: [] }
              : { status: "Da contattare", at: null, history: [] },
          },
        } : {}),
      });
    }),
  };
}
function Auth() {
  const [row, set] = state(null),
    [err, error] = state("");
  async function login(e) {
    e.preventDefault();
    try {
      const { error: a } = await db.auth.signInWithPassword(
        Object.fromEntries(new FormData(e.target)),
      );
      if (a) throw a;
      const { data, error: b } = await db.from("cam").select().single();
      if (b) throw b;
      set(data);
    } catch {
      error("Accesso negato o database non disponibile.");
    }
  }
  if (!db && (url || key || import.meta.env.VITE_PRIVATE === "true"))
    return <center>Configurazione Supabase incompleta.</center>;
  if (db && !row)
    return (
      <form className="card login" onSubmit={login}>
        <h1>CAM</h1>Area riservata
        <input name="email" placeholder="Email" type="email" required />
        <input
          name="password"
          type="password"
          placeholder="Password"
          required
        />
        <button className="primary">Accedi</button>
        {err}
      </form>
    );
  return <App initial={row} />;
}
function Spark({ values, color }) {
  const max = Math.max(...values, 1);
  const p = values
    .map(
      (v, i) => (i * 100) / (values.length - 1) + "," + (37 - (32 * v) / max),
    )
    .join(" ");
  return (
    <svg viewBox="0 0 100 40" className="spark">
      <defs>
        <linearGradient id={"g" + color.slice(1)} x2="0" y2="1">
          <stop stopColor={color} stopOpacity=".32" />
          <stop offset="1" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <polygon
        points={"0,40 " + p + " 100,40"}
        fill={"url(#g" + color.slice(1) + ")"}
      />
      <polyline
        points={p}
        stroke={color}
        strokeWidth="2"
        fill="none"
        strokeLinejoin="round"
      />
    </svg>
  );
}
const slugs = { linkedin: 19, facebook: 20, priorita: 17, whatsapp: 12, instagram: 13, dashboard: 0 };
const pageFromHash = () => slugs[location.hash.replace("#", "").toLowerCase()] ?? 0;
function App({ initial }) {
  const [row, set] = state(() => initial || { data: demo(), rev: 0 }),
    [page, P] = state(pageFromHash),
    [q, Q] = state(""),
    [filter, F] = state(""),
    [sector, S] = state(""),
    [edit, E] = state(null),
    [menu, M] = state(false),
    [days, D] = state(30),
    [msg, T] = state(""),
    [busy, B] = state(false),
    [batch, I] = state(null),
    [selected, SEL] = state([]),
    [undo, UNDO] = state(null),
    [revMode, RM] = state("");
  const data = row.data,
    ls = data.leads,
    go = (i, mode = "") => {
      P(i);
      const slug = Object.keys(slugs).find((k) => slugs[k] === i);
      if (slug && location.hash !== "#" + slug) history.replaceState(null, "", "#" + slug);
      else if (!slug && location.hash) history.replaceState(null, "", location.pathname + location.search);
      RM(mode);
      SEL([]);
      Q("");
      F("");
      S("");
      M(false);
      window.scrollTo(0, 0);
    };
  useEffect(() => {
    const onHash = () => P(pageFromHash());
    addEventListener("hashchange", onHash);
    return () => removeEventListener("hashchange", onHash);
  }, []);
  async function save(changes, message = "Modifiche salvate") {
    if (busy) return;
    B(true);
    if(changes.leads){const old=new Map(ls.map(v=>[v.id,v]));changes.leads=changes.leads.map(v=>v.stage===4&&old.get(v.id)?.stage!==4?{...v,wonAt:Date.now()}:v)}
    const next = { rev: row.rev + 1, data: { ...data, ...changes } };
    try {
      if (db) {
        const { error } = await db
          .from("cam")
          .update(next)
          .eq("rev", row.rev)
          .select("rev")
          .single();
        if (error) throw error;
      }
      set(next);
      E(null);
      I(null);
      T(message);
      return true;
    } catch {
      T("Salvataggio fallito. Ricarica per sincronizzare i dati.");
    } finally {
      B(false);
    }
  }
  useEffect(() => {
    const t = setTimeout(() => T(""), 5500);
    return () => clearTimeout(t);
  }, [msg]);
  useEffect(() => {
    if (!db || edit || batch || busy) return;
    const id = setInterval(async () => {
      const { data: r } = await db
        .from("cam")
        .select()
        .gt("rev", row.rev)
        .maybeSingle();
      if (r) set((old) => (old.rev < r.rev ? r : old));
    }, 30000);
    return () => clearInterval(id);
  }, [row, edit, batch, busy]);
  const patch = (l) => save({ leads: ls.map((x) => (x.id === l.id ? l : x)) });
  async function deleteLeads(list) {
    const targets = list.filter((l) => ls.some((x) => x.id === l.id));
    if (!targets.length || busy) return;
    const names = targets.slice(0, 5).map((l) => l.name).join(", "),
      extra = targets.length > 5 ? " e altri " + (targets.length - 5) : "",
      risk = targets.some(consentRisk);
    if (
      !window.confirm(
        "Eliminare definitivamente " +
          (targets.length === 1 ? "il lead " : targets.length + " lead: ") +
          names + extra + "?\n\nL'eliminazione è irreversibile." +
          (risk
            ? "\n\nAttenzione: tra i lead selezionati c'è storico di consensi, opposizioni o STOP. Eliminandolo perdi quella traccia e il contatto potrebbe essere reimportato in futuro."
            : ""),
      )
    )
      return;
    const { kept, removed } = removeLeads(ls, targets.map((l) => l.id));
    if (await save({ leads: kept }, "Lead eliminati")) {
      UNDO({ removed });
      SEL([]);
    }
  }
  async function undoDelete() {
    if (!undo || busy) return;
    if (await save({ leads: restoreLeads(ls, undo.removed) }, "Lead ripristinati"))
      UNDO(null);
  }
  useEffect(() => {
    if (!undo) return;
    const t = setTimeout(() => UNDO(null), 20000);
    return () => clearTimeout(t);
  }, [undo]);
  const shown = ls.filter(
    (l) =>
      [l.name, l.sector, l.email, l.site, l.phone]
        .join(" ")
        .toLowerCase()
        .includes(q.toLowerCase()) &&
      (!filter || stages[l.stage] === filter) &&
      (!sector || l.sector === sector),
  );
  const latest = Date.now(),
    start = new Date();
  start.setHours(0, 0, 0, 0);
  const series = Array.from({ length: days }, (_, i) => {
    const t = +start - day * (days - i - 1),
      a = ls.filter((l) => l.created >= t && l.created < t + day);
    return {
      giorno: date(t).slice(0, -5),
      Lead: a.length,
      Qualificati: a.filter((l) => l.stage > 0 && l.stage < 5).length,
    };
  });
  const period = ls.filter((l) => l.created >= +start - day * (days - 1));
  const metrics = [
    ["Lead totali", Users, 4, (l) => true],
    ["Lead qualificati", UserRoundCheck, 0, (l) => l.stage > 0 && l.stage < 5],
    ["In trattativa", Target, 1, (l) => l.stage === 3],
    ["Clienti acquisiti", Layers, 2, (l) => l.stage === 4],
  ];
  const table = (rows, selectable = false) => {
    const shownIds = rows.map((l) => l.id),
      allSelected =
        selectable && rows.length > 0 && shownIds.every((id) => selected.includes(id));
    return (
    <div className="overflow-auto">
      <table>
        <thead>
          <tr>
            {selectable && (
              <th>
                <input
                  type="checkbox"
                  aria-label="Seleziona tutti i lead mostrati"
                  checked={allSelected}
                  onChange={(e) =>
                    SEL(
                      e.target.checked
                        ? [...new Set([...selected, ...shownIds])]
                        : selected.filter((id) => !shownIds.includes(id)),
                    )
                  }
                />
              </th>
            )}
            {[
              "Azienda",
              "Settore",
              "Punteggio",
              "Stato",
              "Data inserimento",
              "",
            ].map((a) => (
              <th key={a}>{a}</th>
            ))}
            {selectable && <th></th>}
          </tr>
        </thead>
        <tbody>
          {rows.map((l, i) => (
            <tr key={l.id} onClick={() => E(l)}>
              {selectable && (
                <td onClick={(e) => e.stopPropagation()}>
                  <input
                    type="checkbox"
                    aria-label={"Seleziona " + l.name}
                    checked={selected.includes(l.id)}
                    onChange={(e) =>
                      SEL(
                        e.target.checked
                          ? [...selected, l.id]
                          : selected.filter((id) => id !== l.id),
                      )
                    }
                  />
                </td>
              )}
              <td>
                <span
                  className="initial"
                  style={{ "--c": colors[[1, 4, 2, 0, 3][i % 5]] }}
                >
                  {l.name
                    .split(" ")
                    .map((x) => x[0])
                    .join("")
                    .slice(0, 2)
                    .toUpperCase()}
                </span>
                {l.name}
              </td>
              <td>{l.sector || "—"}</td>
              <td>
                <strong
                  style={{ color: score(l) >= 70 ? colors[4] : colors[2] }}
                >
                  {score(l)}
                </strong>{" "}
                / 100
              </td>
              <td>
                <span className="badge" style={{ "--c": colors[l.stage] }}>
                  ●　{stages[l.stage]}
                </span>
              </td>
              <td>{date(l.created)}</td>
              <td>
                <button aria-label={"Apri " + l.name}>
                  <ChevronRight />
                </button>
              </td>
              {selectable && (
                <td>
                  <button
                    aria-label={"Elimina " + l.name}
                    title={"Elimina " + l.name}
                    disabled={busy}
                    style={{ color: "#ff8394" }}
                    onClick={(e) => {
                      e.stopPropagation();
                      deleteLeads([l]);
                    }}
                  >
                    <Trash2 size={18} />
                  </button>
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
      {!rows.length && <p>Nessun lead trovato</p>}
    </div>
    );
  };
  const written = batch?.written && writtenBatch(batch.original,ls,batch.record);
  const actions = (
    <>
      <label className="btn">
        <Upload />
        Importa CSV
        <input
          hidden
          type="file"
          accept=".csv"
          onChange={async (e) => {
            const f = e.target.files[0];
            e.target.value = "";
            if (!f) return;
            try {
              const rows = csv(await f.text());
              I({ rows: unique(rows, ls), original:rows, total: rows.length, record:{} });
            } catch (err) {
              T(err.message);
            }
          }}
        />
      </label>
      <button
        className="primary"
        onClick={() => E(lead({ name: "", email: "" }))}
      >
        <Plus />
        Nuovo lead
      </button>
    </>
  );
  return (
    <>
      <aside className={menu ? "open" : ""}>
        <div className="logo">
          <svg width="37" height="37" viewBox="0 0 40 40">
            <path
              fill="#49e6b5"
              d="M1 33 16 6h9L10 33zm14 0L28 10l5 8-9 15zm14 0 7-12 4 12z"
            />
          </svg>
          CAM
          <button className="mobile ml-auto" onClick={() => M(false)}>
            <X />
          </button>
        </div>
        {[0,17,1,2,3,4,11,12,13,19,20,5,6,7,14,15,16,8,9,18,10].map(i => { const a=pages[i];
          const Icon = icons[i];
          return (
            <React.Fragment key={a}>
              {[0, 4, 8, 14].includes(i) && (
                <small>
                  {i === 0
                    ? "Area di lavoro"
                    : i === 4
                      ? "Acquisizione"
                      : i===14?"Marketing · CAM 9":"Sistema"}
                </small>
              )}
              <button className={page === i ? "on" : ""} onClick={() => go(i)}>
                <Icon />
                {a}
                {(i === 19 || i === 20) && (() => { const net = i === 19 ? "linkedin" : "facebook"; const n = ls.filter((l) => socialQueue(l, net)).length + ls.filter((l) => socialDue(l, net)).length; return n ? <span className="ml-auto" style={{background:"#49e6b5",color:"#06281e",borderRadius:999,padding:"0 7px",fontSize:12,fontWeight:700}}>{n}</span> : null; })()}
              </button>
            </React.Fragment>
          );
        })}
        <div className="mt-auto profile">
          <span className="initial" style={{ "--c": colors[4] }}>
            PM
          </span>
          <div>
            Area personale<p>{db ? "Amministratore" : "Demo temporanea"}</p>
          </div>
          {db && (
            <button
              title="Esci"
              onClick={async () => {
                await db.auth.signOut({ scope: "local" });
                location.reload();
              }}
            >
              <LogOut />
            </button>
          )}
        </div>
      </aside>
      <main>
        <header>
          <button onClick={() => M(true)} className="mobile">
            <Menu />
          </button>
          <div className="desk flex items-center gap-3">
            <PanelLeft />
            Area di lavoro
            <ChevronRight />
            <b>{pages[page]}</b>
          </div>
          <label className="search ml-auto">
            <Search />
            <input
              placeholder="Cerca lead..."
              value={q}
              onChange={(e) => {
                if (page !== 1) go(1);
                Q(e.target.value);
              }}
            />
          </label>
          <span className="mode">{db ? "●  Privato" : "●  Dati demo"}</span>
        </header>
        <article>
          <div className="row mb-6">
            <div className="mr-auto">
              <h1>{page ? pages[page] : "Panoramica"}</h1>
              {!page && <p>Monitora le attività e i risultati commerciali.</p>}
            </div>
            {page < 3 && actions}
          </div>
          {page !== 18 && <PauseBanner {...{data,go}}/>}
          {page === 18 && <Pause {...{data,save,busy}}/>}
          {!page && (
            <>
              <Brief {...{data,go}}/>
              <div className="mb-5"><Pause {...{data,save,busy}}/></div>
              <Daily {...{ data, save, db, busy, go }} />
              <section className="grid gap-4 grid-cols-2 xl:grid-cols-4">
                {metrics.map(([a, Icon, c, test]) => (
                  <div className="card kpi" key={a}>
                    <div className="flex items-center gap-2">
                      <span className="initial" style={{ "--c": colors[c] }}>
                        <Icon />
                      </span>
                      {a}
                    </div>
                    <h1>{ls.filter(test).length}</h1>
                    <p>
                      <strong>+{period.filter(test).length}</strong> in {days}{" "}
                      giorni
                    </p>
                    <Spark
                      color={colors[c]}
                      values={Array.from(
                        { length: 15 },
                        (_, i) =>
                          period.filter(
                            (l) =>
                              test(l) &&
                              Math.floor(
                                ((latest - l.created) / day / days) * 15,
                              ) ===
                                14 - i,
                          ).length,
                      )}
                    />
                  </div>
                ))}
              </section>
              <div className="grid lg:grid-cols-[1.8fr_1fr] gap-5 my-5">
                <div className="card min-w-0">
                  <div className="row">
                    <h2>Andamento lead</h2>
                    <select value={days} onChange={(e) => D(+e.target.value)}>
                      {[7, 30, 90].map((d) => (
                        <option key={d} value={d}>
                          Ultimi {d} giorni
                        </option>
                      ))}
                    </select>
                  </div>
                  <p className="my-4">
                    <strong>●</strong>　Lead totali　　{" "}
                    <span style={{ color: colors[0] }}>●</span>　Qualificati
                  </p>
                  <ResponsiveContainer width="100%" height={214}>
                    <AreaChart
                      data={series}
                      margin={{ top: 8, right: 12, left: -26, bottom: 0 }}
                    >
                      <CartesianGrid
                        vertical={false}
                        stroke="#2a3241"
                        strokeDasharray="4 5"
                      />
                      <XAxis
                        dataKey="giorno"
                        tickMargin={9}
                        minTickGap={23}
                        axisLine={false}
                        tickLine={false}
                      />
                      <YAxis
                        allowDecimals={false}
                        axisLine={false}
                        tickLine={false}
                      />
                      <Tooltip
                        contentStyle={{
                          background: "#101722",
                          border: "1px solid #354354",
                          borderRadius: 10,
                        }}
                      />
                      {["Lead", "Qualificati"].map((a, i) => (
                        <React.Fragment key={a}>
                          <defs>
                            <linearGradient id={a} x2="0" y2="1">
                              <stop
                                stopColor={colors[i ? 0 : 4]}
                                stopOpacity=".34"
                              />
                              <stop
                                offset="1"
                                stopColor={colors[i ? 0 : 4]}
                                stopOpacity=".01"
                              />
                            </linearGradient>
                          </defs>
                          <Area
                            type="monotone"
                            dataKey={a}
                            stroke={colors[i ? 0 : 4]}
                            strokeWidth={2.5}
                            fill={"url(#" + a + ")"}
                          />
                        </React.Fragment>
                      ))}
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
                <div className="card">
                  <div className="row">
                    <h2>Pipeline commerciale</h2>
                    <button aria-label="Apri pipeline" onClick={() => go(2)}>
                      <ArrowUpRight />
                    </button>
                  </div>
                  {stages.slice(0, 5).map((a, i) => {
                    const n = ls.filter((l) => l.stage === i).length;
                    return (
                      <button
                        key={a}
                        className="bar"
                        onClick={() => {
                          go(1);
                          F(a);
                        }}
                      >
                        <div className="row">
                          {a}
                          <b className="ml-auto">{n}</b>
                          <p>{Math.round((n * 100) / (ls.length || 1))}%</p>
                        </div>
                        <div className="track">
                          <div
                            style={{
                              background: colors[i],
                              width: (n * 100) / (ls.length || 1) + "%",
                            }}
                          />
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
              <div className="card !p-0">
                <div className="row p-5">
                  <h2>Lead recenti</h2>
                  <button className="accent" onClick={() => go(1)}>
                    Vedi tutti <ArrowUpRight />
                  </button>
                </div>
                {table(ls.slice(0, 6))}
              </div>
            </>
          )}
          {page === 1 && (
            <div className="card !p-0">
              <div className="row p-4">
                <h2>{shown.length} lead</h2>
                <select value={filter} onChange={(e) => F(e.target.value)}>
                  <option value="">Tutti gli stati</option>
                  {stages.map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
                <select value={sector} onChange={(e) => S(e.target.value)}>
                  <option value="">Tutti i settori</option>
                  {[...new Set(ls.map((l) => l.sector).filter(Boolean))].map(
                    (x) => (
                      <option key={x}>{x}</option>
                    ),
                  )}
                </select>
                <button
                  className="btn"
                  disabled={busy || !selected.length}
                  style={{ color: "#ff8394" }}
                  onClick={() =>
                    deleteLeads(ls.filter((l) => selected.includes(l.id)))
                  }
                >
                  <Trash2 size={16} /> Elimina selezionati ({selected.length})
                </button>
              </div>
              {table(shown, true)}
            </div>
          )}
          {page === 2 && (
            <div className="flex overflow-auto gap-3">
              {stages.map((s, i) => (
                <div
                  key={s}
                  className="min-w-56 flex-1"
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    const l = ls.find(
                      (x) => x.id === e.dataTransfer.getData("text"),
                    );
                    if (l)
                      patch({
                        ...l,
                        stage: i,
                        active: i >= 4 ? false : l.active,
                      });
                  }}
                >
                  <h2 style={{ color: colors[i] }}>{s}</h2>
                  {ls
                    .filter((l) => l.stage === i)
                    .map((l) => (
                      <button
                        draggable
                        onDragStart={(e) =>
                          e.dataTransfer.setData("text", l.id)
                        }
                        className="card mt-3 w-full justify-between"
                        key={l.id}
                        onClick={() => E(l)}
                      >
                        {l.name}{l.booking?.status==="booked" && <small>Call prenotata</small>}
                        <strong>{score(l)}</strong>
                      </button>
                    ))}
                </div>
              ))}
            </div>
          )}
          {page===11 && <Finder {...{data,save,db,busy}}/>}
          {page===17 && <Revenue key={revMode} {...{data,save,busy,go,initialMode:revMode}}/>}
          {page===19 && <ChannelQueue key="linkedin" channel="linkedin" {...{data,save,busy,go}}/>}
          {page===20 && <ChannelQueue key="facebook" channel="facebook" {...{data,save,busy,go}}/>}
          {page>=14 && page<17 && <Library key={page} {...{data,save,db,busy,page,go}}/>}
          {page>=12 && page<14 && <Social {...{data,save,db,busy,page}}/>}
          {page > 2 && page<11 && <Modules {...{ page, data, E, Q, q, save }} />}
        </article>
      </main>
      {batch && (
        <div className="overlay">
          <div className="card">
            <h2>
              {batch.rows.length} lead nuovi su {batch.total}
            </h2>
            <label><input type="checkbox" checked={!!batch.written} onChange={e=>I({...batch,written:e.target.checked,record:{}})}/> Registra autorizzazioni scritte per questo CSV</label>
            {batch.written ? <div className="grid gap-2 my-3">
              <p>{written.count} indirizzi registrabili, inclusi quelli già in CAM con email identica. Revoche e opposizioni restano escluse.</p>
              <label>Data comune delle autorizzazioni <input type="date" onChange={e=>I({...batch,record:{...batch.record,date:e.target.value}})}/></label>
              <label><input type="checkbox" onChange={e=>I({...batch,record:{...batch.record,confirmed:e.target.checked}})}/> Confermo che ogni indirizzo ha autorizzato per iscritto le email commerciali di Aura Consulting e che la prova è rintracciabile per indirizzo.</label>
              <p>Per date diverse usa Importa consensi. Se gli invii automatici sono attivi, gli idonei entreranno in coda.</p>
            </div> : <p>Importazione senza consenso. I duplicati sono esclusi.</p>}
            {table(batch.rows.slice(0, 4).map(lead))}
            <div className="row mt-4">
              <button onClick={() => I(null)}>Annulla</button>
              <button
                className="primary"
                disabled={busy || (batch.written ? !written.valid || !written.count : !batch.rows.length)}
                onClick={() =>
                  save({ leads: batch.written ? written.leads : [...batch.rows.map(lead), ...ls] })
                }
              >
                Conferma importazione
              </button>
            </div>
          </div>
        </div>
      )}
      {edit && <Editor {...{ edit, E, ls, save, busy, T, onDelete: deleteLeads }} />}
      {undo ? (
        <div className="toast">
          {undo.removed.length === 1
            ? "Lead eliminato. "
            : undo.removed.length + " lead eliminati. "}
          <button className="btn" disabled={busy} onClick={undoDelete}>
            Annulla
          </button>{" "}
          <button onClick={() => UNDO(null)}>Chiudi</button>
        </div>
      ) : (
        msg && <div className="toast">{msg}</div>
      )}
    </>
  );
}
function Editor({ edit, E, ls, save, busy, T, onDelete }) {
  const [l, L] = state({ ...edit }),
    [tab, U] = state(0),
    [proof, R] = state("");
  const change = (o) => L({ ...l, ...o }),
    others = ls.filter((x) => x.id !== l.id);
  function submit() {
    if (!l.name.trim() || !unique([l], others).length)
      return T("Nome mancante o lead duplicato.");
    if (
      l.email &&
      l.reply &&
      /\b(stop|unsubscribe|disiscrivimi)\b/i.test(l.reply) &&
      !l.history?.some((h) => h.status === "Disiscrizione")
    ) {
      Object.assign(l, consent(l, "Disiscrizione", "Risposta manuale"));
    }
    if (
      l.active &&
      (!allowed(l, ls) ||
        !l.body?.trim() ||
        !l.subject?.trim() ||
        !l.follow?.trim() ||
        l.reply ||
        l.stage >= 4 ||
        !db)
    )
      return T("Verifica consenso, stato e testi della sequenza.");
    save({
      leads:
        others.length === ls.length
          ? [l, ...ls]
          : ls.map((x) => (x.id === l.id ? l : x)),
    });
  }
  function field(k, label, multi = false) {
    const Tag = multi ? "textarea" : "input";
    return (
      <label>
        {label}
        <Tag
          value={l[k] || ""}
          readOnly={
            k === "email" && !!(l.history?.length || l.sent || l.pending)
          }
          onChange={(e) =>
            change({
              [k]: e.target.value,
              active: false,
              ...(k === "reply" ? { classification: "" } : {}),
            })
          }
        />
      </label>
    );
  }
  return (
    <div className="overlay">
      <div className="card editor">
        <div className="row">
          <h2>
            {l.name || "Nuovo lead"} · {score(l)}/100
          </h2>
          <button onClick={() => E(null)}>
            <X />
          </button>
        </div>
        <div className="row my-4">
          {["Profilo", "Analisi", "Messaggi", "Consenso"].map((a, i) => (
            <button
              key={a}
              className={tab === i ? "on" : ""}
              onClick={() => U(i)}
            >
              {a}
            </button>
          ))}
        </div>
        {!tab && (
          <>
            <div className="grid sm:grid-cols-2 gap-x-4">
              {field("name", "Azienda *")}
              {field("sector", "Settore")}
              {field("email", "Email")}
              {field("phone", "Telefono")}
              {field("site", "Sito web")}
              <label>
                <input
                  type="checkbox"
                  checked={!!l.hold}
                  onChange={(e) =>
                    change({ hold: e.target.checked, active: false })
                  }
                />{" "}
                Escludi dai primi contatti automatici
              </label>
              <label>
                Stato
                <select
                  value={l.stage}
                  onChange={(e) =>
                    change({ stage: +e.target.value, active: false })
                  }
                >
                  {stages.map((s, i) => (
                    <option value={i} key={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            {field("notes", "Servizi, recensioni e note", true)}
            <label>
              Appuntamento · ora locale
              <input
                type="datetime-local"
                value={
                  l.meeting
                    ? new Date(
                        l.meeting -
                          new Date(l.meeting).getTimezoneOffset() * 60000,
                      )
                        .toISOString()
                        .slice(0, 16)
                    : ""
                }
                onChange={(e) =>
                  change({
                    meeting: e.target.value ? +new Date(e.target.value) : null,
                  })
                }
              />
            </label>
          </>
        )}
        {tab === 1 && (
          <>
            <p>
              Il worker analizza la pagina iniziale pubblica. Gemini riceve
              settore, note e report. Rimuovi i dati personali prima di
              procedere.
            </p>
            <button
              disabled={!db}
              className="btn my-3"
              onClick={() =>
                change({ job: !l.job, ...(!l.job ? { report: "" } : {}) })
              }
            >
              {l.job ? "Annulla richiesta" : "Richiedi analisi e mini-audit AI"}
            </button>
            {!db && <p>Servizi cloud non collegati.</p>}
            <p className="whitespace-pre-wrap">{l.report}</p>
            {field("audit", "Mini-audit", true)}
          </>
        )}
        {tab === 2 && (
          <>
            <div className="row">
              <button
                className="btn"
                onClick={() => change({ ...drafts(l), active: false })}
              >
                Genera bozze {l.variant}
              </button>
              {!l.sent && (
                <button
                  onClick={() =>
                    change({
                      variant: l.variant === "A" ? "B" : "A",
                      active: false,
                    })
                  }
                >
                  Cambia variante
                </button>
              )}
            </div>
            {field("offer", "Offerta", true)}
            {field("subject", "Oggetto")}
            {field(
              "body",
              "Email · firma e istruzione STOP aggiunte all’invio",
              true,
            )}
            {l.firstOnly && l.sent ? <label>
              <input type="checkbox" checked={!!l.followStop}
                onChange={e=>change({followStop:e.target.checked})} /> Sospendi i follow-up automatici
            </label> : field("follow", "Sollecito dopo 4 giorni", true)}
            {field("wa", "WhatsApp · solo bozza", true)}
            {field("reply", "Risposta ricevuta", true)}
            <p>{l.classification}</p>
            <label>
              <input
                type="checkbox"
                disabled={!db || !l.reply}
                checked={!!l.classify}
                onChange={(e) => change({ classify: e.target.checked })}
              />{" "}
              Classifica risposta con Gemini dopo il salvataggio
            </label>
            <label>
              <input
                type="checkbox"
                checked={!!l.active}
                disabled={
                  !!l.firstOnly ||
                  !db ||
                  !allowed(l, ls) ||
                  !!l.pending ||
                  !!l.reply ||
                  !!l.followed ||
                  l.stage >= 4
                }
                onChange={(e) => change({ active: e.target.checked })}
              />{" "}
              Autorizza sequenza email
            </label>
            <p>
              {!db
                ? "Invio disabilitato in demo"
                : !allowed(l, ls)
                  ? "Consenso email assente o contatto bloccato"
                  : l.pending
                    ? "Verifica manualmente Gmail. Invio incerto."
                    : "Le modifiche ai testi richiedono una nuova autorizzazione."}
            </p>
          </>
        )}
        {tab === 3 && (
          <>
            <p>
              Consenso al marketing via email per{" "}
              {l.email || "indirizzo mancante"}. Opposizioni e disiscrizioni
              bloccano definitivamente gli invii.
            </p>
            <input
              placeholder="Fonte, data e riferimento della prova"
              value={proof}
              onChange={(e) => R(e.target.value)}
            />
            <div className="row my-4">
              {["Consenso", "Opposizione", "Disiscrizione"].map((s) => (
                <button
                  className="btn"
                  key={s}
                  disabled={
                    !valid(l.email) || (s === "Consenso" && !proof.trim())
                  }
                  onClick={() => {
                    L(consent(l, s, proof));
                    R("");
                  }}
                >
                  {s}
                </button>
              ))}
            </div>
            {l.history?.map((h) => (
              <p key={h.at}>
                {when(h.at)} · {h.status} · {h.proof}
              </p>
            ))}
          </>
        )}
        <div className="row mt-5">
          {ls.some((x) => x.id === edit.id) && (
            <button
              className="btn"
              disabled={busy}
              style={{ color: "#ff8394" }}
              onClick={() => onDelete([ls.find((x) => x.id === edit.id)])}
            >
              <Trash2 size={16} /> Elimina lead
            </button>
          )}
          <button className="ml-auto" onClick={() => E(null)}>
            Annulla
          </button>
          <button disabled={busy} className="primary" onClick={submit}>
            Salva lead
          </button>
        </div>
      </div>
    </div>
  );
}
function Modules({ page, data, E, save }) {
  const [term, H] = state("");
  const { leads, log, requests } = data;
  const rows = leads.filter((l) =>
    page === 3
      ? l.meeting
      : page === 5
        ? l.sent || l.active || l.pending
        : page === 6
          ? l.reply
          : l.history?.length,
  );
  if(page===10)return <Aura {...{data,save,E}}/>;
  if (page === 4)
    return (
      <div className="card">
        <p>
          Richieste dai feed RSS configurati nel worker. Un annuncio pubblico
          non implica consenso.
        </p>
        <input
          className="my-4"
          placeholder="Filtra per parola chiave"
          value={term}
          onChange={(e) => H(e.target.value)}
        />
        {!requests.length && <p>Nessun annuncio raccolto.</p>}
        {requests
          .filter((x) => x.title.toLowerCase().includes(term.toLowerCase()))
          .map((x) => (
            <div key={x.link} className="row line">
              <a href={x.link} target="_blank" rel="noreferrer">
                {x.title}
              </a>
              <button
                className="btn"
                onClick={() =>
                  E(lead({ name: x.title, email: "", notes: x.link }))
                }
              >
                Crea lead
              </button>
            </div>
          ))}
      </div>
    );
  if (page === 7)
    return (
      <div className="grid sm:grid-cols-2 gap-5">
        {["A", "B"].map((v) => {
          const a = leads.filter((l) => l.sent && l.variant === v),
            n = a.filter((l) => l.reply).length;
          return (
            <div className="card" key={v}>
              <h2>
                Variante {v} ·{" "}
                {v === "A" ? "Oggetto sul margine" : "Oggetto sul mini-audit"}
              </h2>
              <h1>{a.length ? Math.round((n * 100) / a.length) + "%" : "—"}</h1>
              <p>
                {n} risposte su {a.length} destinatari ·{" "}
                {a.filter((l) => l.stage === 4).length} clienti
              </p>
            </div>
          );
        })}
      </div>
    );
  if (page === 9)
    return (
      <div className="card">
        {!db && import.meta.env.VITE_ARCHIVE && (
          <a className="accent block mb-5" href="./CAM.zip" download>
            Scarica il codice e il README · ZIP
          </a>
        )}
        <h2>
          {data.run
            ? "Ultima esecuzione · " + when(data.run)
            : "Nessuna esecuzione registrata"}
        </h2>
        <p>
          Consumi CAM nelle ultime 24 ore rispetto ai limiti interni. Controlla
          le quote effettive presso i fornitori.
        </p>
        {["Gmail", "FollowUp", "Aura", "Gemini"].map((k) => (
          <h2 className="my-4" key={k}>
            {k==="FollowUp"?"Follow-up":k}　
            {data.usage?.[k]?.filter((t) => t > Date.now() - day).length || 0} /{" "}
            {data.limits?.[k] ?? "—"}
          </h2>
        ))}
        <p>{data.services || "Servizi cloud non verificati"}</p>
        {log.map((x, i) => (
          <p key={i} className="line">
            {when(x.at)} · {x.text}
          </p>
        ))}
      </div>
    );
  return (
    <div className="card">
      {page === 5 && (
        <p>
          In modalità programmata CAM controlla i follow-up dopo 4, 10 e 17 giorni. Per sospenderli apri il lead e scegli Messaggi. Qualsiasi
          risposta interrompe il sollecito.
        </p>
      )}
      {!rows.length && <p>Nessun elemento da mostrare.</p>}
      {rows
        .sort((a, b) => (page === 3 ? a.meeting - b.meeting : 0))
        .map((l) => (
          <button
            key={l.id}
            className="line w-full text-left"
            onClick={() => E(l)}
          >
            <b>{l.name}</b>
            <p>
              {page === 3
                ? when(l.meeting)
                : page === 5
                  ? l.pending
                    ? "Da verificare"
                    : l.followed
                      ? "Completata"
                      : l.firstOnly && l.sent && data.daily?.mode==="scheduled" && data.daily?.maps
                        ? l.reply || l.replyAt || l.hold || l.followStop || l.stage!==2 || l.meeting || !allowed(l,leads) || Date.now()-l.sent>=30*day
                          ? "Sequenza interrotta"
                          : l.followTwo ? "Follow-up 2 inviato · terzo da verificare" : l.followOne ? "Follow-up 1 inviato · secondo da verificare" : "Primo invio effettuato · follow-up da verificare"
                      : l.active
                        ? l.sent
                          ? "In attesa di sollecito"
                          : "In coda"
                        : "Ferma"
                  : page === 6
                    ? (l.classification || "Da valutare") + " · " + l.reply
                    : l.history
                        .map((h) => h.status + " · " + when(h.at))
                        .join(" / ")}
            </p>
            <ChevronRight className="ml-auto" />
          </button>
        ))}
    </div>
  );
}
createRoot(document.getElementById("root")).render(<Auth />);
