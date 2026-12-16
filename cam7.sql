begin;
create schema if not exists cam_internal;
revoke all on schema cam_internal from public,anon,authenticated;
create table if not exists cam_internal.aura_key(id int primary key, secret text not null);
revoke all on cam_internal.aura_key from public,anon,authenticated;
insert into cam_internal.aura_key values (1,replace(gen_random_uuid()::text||gen_random_uuid()::text,'-','')) on conflict do nothing;
create or replace function public.aura_event(event jsonb) returns void language plpgsql security definer set search_path='' as $$
begin
 if not exists(select 1 from cam_internal.aura_key where secret=(current_setting('request.headers',true)::jsonb->>'x-aura-key')) then raise exception 'Accesso negato'; end if;
 if event is null or octet_length(event::text)>4096 or coalesce(event->>'type','') not in ('cal','complete','start') then raise exception 'Evento non valido';end if;
 update public.cam set rev=rev+1,data=jsonb_set(data,'{auraInbox}',coalesce(data->'auraInbox','[]')||jsonb_build_array(event)) where id=1 and jsonb_array_length(coalesce(data->'auraInbox','[]'))<1000;
 if not found then raise exception 'Coda indisponibile';end if;
end $$;
revoke all on function public.aura_event(jsonb) from public;
grant execute on function public.aura_event(jsonb) to anon;
commit;
select secret as aura_key from cam_internal.aura_key where id=1;
