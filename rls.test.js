import test from "node:test";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
test("RLS PostgreSQL, solo il titolare può leggere e aggiornare", async () => {
  const pg = new PGlite();
  const id = "00000000-0000-0000-0000-000000000001";
  try {
    await pg.exec(`create role anon;create role authenticated;create role service_role bypassrls;
 create schema auth; grant usage on schema auth to authenticated;
 create table auth.users(id uuid primary key);insert into auth.users values ('${id}');
 create function auth.uid() returns uuid language sql stable as $$ select current_setting('app.uid')::uuid $$;`);
    await pg.exec(
      readFileSync("schema.sql", "utf8").replace("SOSTITUISCI-CON-UUID", id),
    );
    await pg.exec("set role anon");
    await assert.rejects(pg.query("select * from cam"));
    await pg.exec(
      "reset role;set role authenticated;set app.uid='00000000-0000-0000-0000-000000000002'",
    );
    assert.equal((await pg.query("select * from cam")).rows.length, 0);
    assert.equal(
      (await pg.query("update cam set rev=2 returning rev")).rows.length,
      0,
    );
    await pg.exec("set app.uid='" + id + "'");
    assert.equal(
      (await pg.query("update cam set rev=1 returning rev")).rows.length,
      1,
    );
    await assert.rejects(pg.query("update cam set owner=owner"));
  } finally {
    await pg.close();
  }
});
test("connettore CRM senza accesso ai dati, con token e prova obbligatori", async () => {
  const pg = new PGlite();
  try {
    await pg.exec(
      "create role anon;create role authenticated;create table cam(id int,rev int,data jsonb);insert into cam values (1,0,'{}')",
    );
    await pg.exec(readFileSync("crm.sql", "utf8"));
    const { token } = (
      await pg.query("select token from cam_internal.connector")
    ).rows[0];
    await pg.exec("set role anon");
    const send = (event) =>
      pg.query("select public.cam_event($1::jsonb)", [JSON.stringify(event)]);
    const r = {
      email: "info@example.org",
      status: "consent",
      source: "modulo",
      date: "2025-01-10",
      proof: "ID001",
      company: "Studio",
      sector: "Design",
      marketing_email: true,
    };
    await assert.rejects(send(r));
    await pg.query("select set_config('request.headers',$1,false)", [
      JSON.stringify({ "x-cam-token": token }),
    ]);
    await assert.rejects(send({ ...r, marketing_email: false }));
    await assert.rejects(pg.query("select token from cam_internal.connector"));
    await send(r);
    await send({ email: r.email, status: "stop" });
    await pg.exec("reset role");
    const row = (await pg.query("select * from cam")).rows[0];
    assert.equal(row.rev, 2);
    assert.equal(row.data.inbox[1][3], "Opposizione");
  } finally {
    await pg.close();
  }
});
