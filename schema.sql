begin;
create table public.cam(
 id int primary key default 1 check(id=1),
 owner uuid not null references auth.users(id),
 rev bigint not null default 0,
 data jsonb not null default '{"leads":[],"log":[],"requests":[]}'
);
alter table public.cam enable row level security;
revoke all on public.cam from public,anon,authenticated;
grant select,update(data,rev) on public.cam to authenticated;
grant select,update on public.cam to service_role;
create policy lettura on public.cam for select to authenticated using ((select auth.uid())=owner);
create policy modifica on public.cam for update to authenticated using ((select auth.uid())=owner) with check ((select auth.uid())=owner);
insert into public.cam(owner) values ('SOSTITUISCI-CON-UUID');
commit;
