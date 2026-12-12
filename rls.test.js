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
