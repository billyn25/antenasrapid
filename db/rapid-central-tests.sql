begin;
do $$ begin
 if (select count(*) from rapid_private.pages)<>3841 then raise exception 'catalog mismatch'; end if;
 if (select count(*) from rapid_private.owners)<>1 then raise exception 'owner count'; end if;
 if has_table_privilege('anon','rapid_private.leads','SELECT') or has_table_privilege('authenticated','rapid_private.leads','SELECT') then raise exception 'lead table exposed'; end if;
 if has_table_privilege('anon','rapid_private.events','SELECT') or has_table_privilege('authenticated','rapid_private.events','SELECT') then raise exception 'event table exposed'; end if;
 if has_function_privilege('anon','public.rapid_dashboard(date,date)','EXECUTE') or has_function_privilege('anon','public.rapid_get_leads(date,timestamptz)','EXECUTE') then raise exception 'anon read RPC'; end if;
 if not exists(select 1 from cron.job where jobname='rapid-central-purge' and active and command='select rapid_private.purge_expired()') then raise exception 'retention job missing'; end if;
end $$;
update rapid_private.settings set stats_enabled=true,leads_enabled=true where id;
set local role anon;
select set_config('request.headers','{"origin":"https://www.antenasrapid.com"}',true);
do $$ begin
 if public.rapid_record_event('{"event_id":"00000000-0000-4000-8000-000000000001","visit_id":"00000000-0000-4000-8000-000000000002","kind":"page_view","path":"/","source":"google"}') is distinct from true then raise exception 'valid event rejected'; end if;
 if public.rapid_record_event('{"event_id":"00000000-0000-4000-8000-000000000003","visit_id":"00000000-0000-4000-8000-000000000002","kind":"page_view","path":"/","source":"google","phone":"000000000"}') is distinct from false then raise exception 'PII in event accepted'; end if;
 if public.rapid_record_event('{"event_id":"00000000-0000-4000-8000-000000000003","visit_id":"00000000-0000-4000-8000-000000000002","kind":"phone","path":"/fake","source":"google"}') is distinct from false then raise exception 'unknown path accepted'; end if;
 if public.rapid_record_lead('{"lead_id":"00000000-0000-4000-8000-000000000003","path":"/","province":"bizkaia","locality":"Prueba ficticia","phone":"000000000","service":"tdt","details":"Prueba ficticia"}') is distinct from true then raise exception 'valid lead rejected'; end if;
 if public.rapid_record_lead('{"lead_id":"00000000-0000-4000-8000-000000000003","path":"/","province":"bizkaia","locality":"Prueba ficticia","phone":"000000000","service":"tdt","details":"Prueba ficticia"}') is distinct from true then raise exception 'duplicate rejected'; end if;
end $$;
select set_config('request.headers','{"origin":"https://irrelevant.invalid"}',true);
do $$ begin
 if public.rapid_record_event('{"event_id":"00000000-0000-4000-8000-000000000004","visit_id":"00000000-0000-4000-8000-000000000002","kind":"phone","path":"/","source":"google"}') is distinct from false then raise exception 'wrong origin accepted'; end if;
end $$;
reset role;
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8000-000000000099","session_id":"00000000-0000-4000-8000-000000000098","role":"authenticated"}',true);
do $$ begin
 begin
  perform public.rapid_dashboard(current_date,current_date);
  raise exception 'unauthorized read';
 exception when insufficient_privilege then null; end;
end $$;
reset role;
select set_config('request.jwt.claims', (select jsonb_build_object('sub',o.user_id,'session_id',s.id,'role','authenticated')::text from rapid_private.owners o join auth.sessions s on s.user_id=o.user_id order by s.created_at desc limit 1),true) is not null;
set local role authenticated;
do $$ declare j jsonb; l jsonb; begin
 j:=public.rapid_dashboard((now() at time zone 'Europe/Madrid')::date,(now() at time zone 'Europe/Madrid')::date);
 if jsonb_array_length(public.rapid_dashboard((now() at time zone 'Europe/Madrid')::date-89,(now() at time zone 'Europe/Madrid')::date)->'days')<>90 then raise exception 'custom range'; end if;
 l:=public.rapid_get_leads((now() at time zone 'Europe/Madrid')::date,null);
 if (j->'current'->>'visits')::int<>1 or (j->'current'->>'leads')::int<>1 or jsonb_array_length(l)<>1 then raise exception 'owner metrics mismatch'; end if;
end $$;
reset role;
update rapid_private.events set received_at=now()-interval '91 days' where event_id='00000000-0000-4000-8000-000000000001';
update rapid_private.leads set received_at=now()-interval '91 days' where lead_id='00000000-0000-4000-8000-000000000003';
select rapid_private.purge_expired();
do $$ begin if (select count(*) from rapid_private.events)<>0 or (select count(*) from rapid_private.leads)<>0 then raise exception 'retention failed'; end if; end $$;
rollback;
select stats_enabled,leads_enabled,(select count(*) from rapid_private.events) event_count,(select count(*) from rapid_private.leads) lead_count from rapid_private.settings;
