import test from "node:test";
import assert from "node:assert/strict";
import { lead, drafts, consent, day } from "./core.js";
test("worker con HTTP locale simulato, invio autorizzato e stop prima del follow-up", async () => {
  const original = global.fetch;
  const make = (email) => {
    const l = lead({ name: "Demo", email });
    return { ...consent(l, "Consenso", "prova"), ...drafts(l), active: true };
  };
  const row = {
    rev: 0,
    data: {
      daily: { mode: "review" },
      log: [],
      requests: [],
      leads: [
        make("a@example.org"),
        { ...make("b@example.org"), permission: null },
        { ...make("c@example.org"), sent: Date.now() - day * 6 },
      ],
    },
  };
  let sends = 0;
  Object.assign(process.env, {
    SUPABASE_URL: "https://demo.example",
    SUPABASE_SECRET: "test",
    REFRESH: "test",
    SEND: "true",
    SIGNATURE: "Firma",
    FEEDS: "",
  });
  global.fetch = async (url, options = {}) => {
    const u = String(url);
    if (u.includes("demo.example")) {
      if (options.body) Object.assign(row, JSON.parse(options.body));
      return Response.json(row);
    }
    if (u.includes("oauth2")) return Response.json({ access_token: "test" });
    if (u.endsWith("/send")) {
      assert(row.data.leads[0].pending);
      sends++;
      return Response.json({ id: "m" });
    }
    if (u.includes("messages?"))
      return Response.json({ messages: [{ id: "m" }] });
    return Response.json({ snippet: "STOP" });
  };
  try {
    await import("./worker.js");
    assert.equal(sends, 1);
    assert(row.data.leads[0].sent);
    assert.equal(row.data.leads[2].permission, "Disiscrizione");
  } finally {
    global.fetch = original;
  }
});
test("Instagram usa solo note e settore e salta i profili senza note", async () => {
  const original = global.fetch;
  const row = {
    rev: 0,
    data: {
      log: [],
      requests: [],
      leads: [
        {
          job: true,
          site: "https://www.instagram.com/esempio/",
          notes: "Lezioni di yoga",
          sector: "Fitness",
        },
        { job: true, site: "instagram.com/esempio" },
      ],
    },
  };
  Object.assign(process.env, {
    REFRESH: "",
    SEND: "false",
    GEMINI_KEY: "test",
    SUPABASE_URL: "https://demo.example",
    SUPABASE_SECRET: "test",
    FEEDS: "",
  });
  let calls = 0;
  global.fetch = async (url, options = {}) => {
    if (String(url).includes("demo.example")) {
      if (options.body) Object.assign(row, JSON.parse(options.body));
      return Response.json(row);
    }
    assert(String(url).includes("generativelanguage.googleapis.com"));
    calls++;
    assert.match(options.body, /Lezioni di yoga/);
    assert(!options.body.includes("instagram.com"));
    return Response.json({
      candidates: [{ content: { parts: [{ text: "Risultato di prova" }] } }],
    });
  };
  try {
    await import("./worker.js?instagram");
    assert.equal(calls, 1);
    assert.equal(row.data.leads[0].audit, "Risultato di prova");
    assert.equal(row.data.leads[1].job, false);
    assert(row.data.log.some((x) => x.text.includes("Aggiungi nelle note")));
  } finally {
    global.fetch = original;
  }
});
test("approvazione giornaliera, un solo invio anche su due esecuzioni", async () => {
  const { snapshot, rome } = await import("./daily.js");
  const dns = (await import("node:dns/promises")).default;
  const { syncBuiltinESMExports } = await import("node:module");
  const mx = dns.resolveMx,
    old = global.fetch;
  dns.resolveMx = async () => [{ exchange: "mx.example.org" }];
  syncBuiltinESMExports();
  const l = consent(
    lead({ email: "prova@example.org", name: "Hotel Blu", sector: "Hotel" }),
    "Consenso",
    "prova",
  );
  const b = lead({ name: "Azienda", email: "info@example.org" });
  const row = {
    rev: 0,
    data: {
      daily: { mode: "review" },
      approval: { date: rome(Date.now()), items: [snapshot(l), snapshot(b)] },
      log: [],
      requests: [],
      leads: [l, b],
    },
  };
  let sends = 0;
  Object.assign(process.env, {
    SUPABASE_URL: "https://demo.example",
    SUPABASE_SECRET: "test",
    REFRESH: "test",
    SEND: "true",
    SIGNATURE: "Firma",
    FEEDS: "",
  });
  global.fetch = async (url, options = {}) => {
    const u = String(url);
    if (u.includes("demo.example")) {
      if (options.body) Object.assign(row, JSON.parse(options.body));
      return Response.json(row);
    }
    if (u.includes("oauth2")) return Response.json({ access_token: "test" });
    if (u.endsWith("/send")) {
      sends++;
      assert(row.data.leads[0].pending);
      const raw = Buffer.from(
        JSON.parse(options.body).raw,
        "base64url",
      ).toString();
      assert.match(raw, /To: prova@example.org/);
      const text = Buffer.from(raw.split("\r\n\r\n")[1], "base64").toString();
      assert.match(text, /prenotazioni dirette/); assert.ok(text.includes("<strong>Posso inviarvela nei prossimi giorni?</strong>")); assert.ok(!text.includes("Firma"));
      assert.match(text, /STOP/);
      return Response.json({ id: "m" });
    }
    return Response.json({});
  };
  try {
    await import("./worker.js?invio1");
    await import("./worker.js?invio2");
    assert.equal(sends, 1);
    assert(row.data.leads[0].sent);
    assert.equal(row.data.leads[0].active, false);
    assert.equal(row.data.usage.Gmail.length, 1);
  } finally {
    global.fetch = old;
    dns.resolveMx = mx;
    syncBuiltinESMExports();
  }
});
test("prova tecnica solo al mittente con invii commerciali spenti", async () => {
  const original = global.fetch;
  const row = {
    rev: 0,
    data: {
      daily: { mode: "pause" },
      testRequested: Date.now(),
      log: [],
      requests: [],
      leads: [
        {
          ...consent(
            lead({ email: "prova@example.org", name: "Demo" }),
            "Consenso",
            "prova",
          ),
          active: true,
          body: "test",
          follow: "test",
          subject: "test",
        },
      ],
    },
  };
  Object.assign(process.env, {
    SUPABASE_URL: "https://demo.example",
    SUPABASE_SECRET: "test",
    REFRESH: "test",
    SEND: "false",
    SIGNATURE: "",
    FEEDS: "",
  });
  let count = 0;
  global.fetch = async (url, options = {}) => {
    const u = String(url);
    if (u.includes("demo.example")) {
      if (options.body) Object.assign(row, JSON.parse(options.body));
      return Response.json(row);
    }
    if (u.includes("oauth2")) return Response.json({ access_token: "test" });
    if (u.endsWith("/profile"))
      return Response.json({ emailAddress: "mittente@example.org" });
    if (u.endsWith("/send")) {
      count++;
      const raw = Buffer.from(
        JSON.parse(options.body).raw,
        "base64url",
      ).toString();
      assert.match(raw, /To: mittente@example.org/);
      assert(!raw.includes("prova@example.org"));
      return Response.json({ id: "m" });
    }
    throw Error();
  };
  try {
    await import("./worker.js?testprova");
    await import("./worker.js?testprova2");
    assert.equal(count, 1);
    assert.equal(row.data.testRequested, null);
    assert(!row.data.leads[0].sent);
  } finally {
    global.fetch = original;
  }
});

test("Campagna programmata con 10 primi invii già consumati, tre follow-up e stop",async t=>{
  const now=Date.parse("2026-12-18T10:00:00Z");
  t.mock.method(Date,"now",()=>now);
  const make=i=>({...consent(lead({name:"Studio Demo",email:"a"+i+"@example.org"}),"Consenso","prova"),
    firstOnly:true,stage:2,sent:now-4*day,subject:"Demo"});
  const row={rev:0,data:{daily:{mode:"scheduled",maps:true},log:[],requests:[],
    usage:{Gmail:Array(10).fill(now)},leads:[make(1),{...make(2),sent:now-10*day,followOne:now-6*day},
      {...make(7),sent:now-17*day,followOne:now-13*day,followTwo:now-7*day},make(3),{...make(4),followed:now},{...make(5),hold:true},{...make(6),pending:now}]}};
  const old={...process.env};
  t.after(()=>{process.env=old});
  Object.assign(process.env,{SUPABASE_URL:"https://demo.example",SUPABASE_SECRET:"test",REFRESH:"test",SEND:"true",SIGNATURE:"Firma",APIFY_TOKEN:"",FEEDS:""});
  let sends=0;
  t.mock.method(global,"fetch",async(url,options={})=>{
    const u=String(url);
    if(u.includes("demo.example")){
      if(options.body)Object.assign(row,JSON.parse(options.body));
      return Response.json(row);
    }
    if(u.includes("oauth2"))return Response.json({access_token:"test"});
    if(u.endsWith("/send"))return Response.json({id:String(++sends)});
    if(u.includes("messages?"))return Response.json({messages:u.includes("a3%40")?[{id:"stop"}]:[]});
    return Response.json({snippet:"STOP"});
  });
  await import("./worker.js?scheduledFollow");
  await import("./worker.js?scheduledRepeat");
  assert.equal(sends,3);
  assert.equal(row.data.usage.Gmail.length,10);
  assert.equal(row.data.usage.FollowUp.length,3);
  assert.equal(row.data.leads[0].followOne,now);
  assert.equal(row.data.leads[1].followTwo,now);
  assert.equal(row.data.leads[2].followed,now);
  assert.equal(row.data.leads[3].reply,"STOP");
});
test("pausa comunicazioni attiva: nessun invio Gmail, lead resta in coda", async () => {
  const original = global.fetch;
  const l = lead({ name: "Demo", email: "a@example.org" });
  const row = {
    rev: 0,
    data: {
      daily: { mode: "review" },
      commsPause: { until: Date.now() + 6 * 3600000, setAt: Date.now(), choice: 6 },
      log: [],
      requests: [],
      leads: [{ ...consent(l, "Consenso", "prova"), ...drafts(l), active: true }],
    },
  };
  let sends = 0;
  Object.assign(process.env, {
    SUPABASE_URL: "https://demo.example",
    SUPABASE_SECRET: "test",
    REFRESH: "test",
    SEND: "true",
    SIGNATURE: "Firma",
    FEEDS: "",
  });
  global.fetch = async (url, options = {}) => {
    const u = String(url);
    if (u.includes("demo.example")) {
      if (options.body) Object.assign(row, JSON.parse(options.body));
      return Response.json(row);
    }
    if (u.includes("oauth2")) return Response.json({ access_token: "test" });
    if (u.endsWith("/send")) { sends++; return Response.json({ id: "m" }); }
    return Response.json({});
  };
  try {
    await import("./worker.js?pausa");
    assert.equal(sends, 0);
    assert.equal(row.data.leads[0].sent, undefined);
    assert.equal(row.data.leads[0].active, true);
    assert.equal(row.data.mailReady, false);
    assert(row.data.log.some((x) => x.text.includes("Pausa comunicazioni attiva")));
    assert(row.data.services.includes("in pausa"));
  } finally {
    global.fetch = original;
  }
});
