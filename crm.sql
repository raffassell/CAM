-- Eseguire nel solo progetto CAM già configurato. Una nuova esecuzione ruota il token.
begin;
create schema if not exists cam_internal;
revoke all on schema cam_internal from public, anon, authenticated;
create table if not exists cam_internal.connector (
  id int primary key check (id=1), token text not null
);
revoke all on cam_internal.connector from public, anon, authenticated;
insert into cam_internal.connector values (1,replace(gen_random_uuid()::text||gen_random_uuid()::text,'-',''))
on conflict(id) do update set token=excluded.token;
create or replace function public.cam_event(event jsonb) returns void
language plpgsql security definer set search_path='' as $$
declare
  headers jsonb := current_setting('request.headers',true)::jsonb;
  addr text := lower(trim(event->>'email'));
  kind text := event->>'status';
begin
  if not exists(select 1 from cam_internal.connector where id=1 and token=headers->>'x-cam-token') then
    raise exception 'Accesso negato' using errcode='42501';
  end if;
  if event is null or octet_length(event::text)>4096 or kind is null or kind not in ('consent','stop')
     or addr is null or length(addr)>254 or addr !~ '^[a-z0-9._%+-]+@[a-z0-9.-]+[.][a-z]{2,}$'
     or addr like '%..%' or addr like '.%' or addr like '%.@%' or addr like '%@-%' or addr like '%-.%' or addr like '%.-%'
     or length(split_part(addr,'@',1))>64 or exists(select 1 from unnest(string_to_array(split_part(addr,'@',2),'.')) p where length(p)>63)
  then raise exception 'Evento non valido'; end if;
  if kind='consent' and (
    event->'marketing_email' is distinct from 'true'::jsonb or
    nullif(trim(event->>'company'),'') is null or nullif(trim(event->>'sector'),'') is null or
    nullif(trim(event->>'source'),'') is null or nullif(trim(event->>'proof'),'') is null or
    event->>'date' is null or event->>'date' !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' or
    (event->>'date')::date > (now() at time zone 'Europe/Rome')::date
  ) then raise exception 'Prova incompleta'; end if;
  update public.cam set rev=rev+1,
   data=jsonb_set(data,'{inbox}',coalesce(data->'inbox','[]'::jsonb)||jsonb_build_array(
    jsonb_build_array(event->>'company',event->>'sector',addr,
    case when kind='stop' then 'Opposizione' else 'Consenso' end,
    event->>'date',event->>'source',event->>'proof')))
   where id=1 and jsonb_array_length(coalesce(data->'inbox','[]'::jsonb))<1000;
  if not found then raise exception 'Coda non disponibile, riprovare'; end if;
end $$;
revoke all on function public.cam_event(jsonb) from public,authenticated;
grant execute on function public.cam_event(jsonb) to anon;
commit;
select token as token_privato_del_connettore from cam_internal.connector where id=1;
