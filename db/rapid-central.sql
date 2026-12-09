-- Antenas Rapid only. Does not change Parte Digital's tables, functions or auth settings.
-- Set rapid.owner_email privately in the administrator SQL session before installing; never commit the real email.
-- Capture starts disabled and is enabled only after privacy, access and retention verification.
create schema rapid_private;
revoke all on schema rapid_private from public, anon, authenticated;
grant usage on schema rapid_private to anon, authenticated;
create table rapid_private.settings (id boolean primary key default true check(id), stats_enabled boolean not null default false, leads_enabled boolean not null default false);
insert into rapid_private.settings(id) values(true);
create table rapid_private.owners (user_id uuid primary key references auth.users(id) on delete cascade);
insert into rapid_private.owners(user_id) select id from auth.users where lower(email)=lower(current_setting('rapid.owner_email',true)) and email_confirmed_at is not null;
do $$ begin if (select count(*) from rapid_private.owners) <> 1 then raise exception 'Rapid requires exactly one confirmed owner'; end if; end $$;
create table rapid_private.pages (path text primary key, province text not null default '', locality text not null default '');
create table rapid_private.events (
  event_id uuid primary key, visit_id uuid not null, received_at timestamptz not null default now(),
  kind text not null check(kind in ('page_view','phone','whatsapp','form_open','form_submit')),
  path text not null references rapid_private.pages(path),
  source text not null check(source in ('directo','interno','google','bing','duckduckgo','yahoo','facebook','instagram','whatsapp','otros'))
);
create index rapid_events_time_idx on rapid_private.events(received_at desc);
create index rapid_events_visit_idx on rapid_private.events(visit_id,received_at);
create table rapid_private.leads (
  lead_id uuid primary key, received_at timestamptz not null default now(),
  path text not null references rapid_private.pages(path), province text not null,
  locality text not null, phone text not null, service text not null,
  details text not null default '', channels text not null default '',
  timing text not null default '', issue text not null default '', scope text not null default ''
);
create index rapid_leads_time_idx on rapid_private.leads(received_at desc);
create table rapid_private.quotas(bucket timestamptz not null, kind text not null, used integer not null, primary key(bucket,kind));
alter table rapid_private.settings enable row level security;
alter table rapid_private.owners enable row level security;
alter table rapid_private.pages enable row level security;
alter table rapid_private.events enable row level security;
alter table rapid_private.leads enable row level security;
alter table rapid_private.quotas enable row level security;
revoke all on all tables in schema rapid_private from public, anon, authenticated;
create function rapid_private.allowed_origin() returns boolean language sql stable security invoker set search_path='' as $$
 select coalesce((nullif(current_setting('request.headers', true),'')::jsonb->>'origin') in ('https://www.antenasrapid.com','https://antenasrapid.com'),false)
$$;
create function rapid_private.is_owner() returns boolean language sql stable security definer set search_path='' as $$
 select auth.uid() is not null
   and exists(select 1 from rapid_private.owners o where o.user_id=auth.uid())
   and exists(select 1 from auth.sessions s where s.user_id=auth.uid() and s.id::text=(auth.jwt()->>'session_id'))
$$;
create function rapid_private.take_quota(p_kind text,p_max integer) returns boolean language plpgsql security invoker set search_path='' as $$
 declare n integer;
 begin
  insert into rapid_private.quotas(bucket,kind,used) values(date_trunc('hour',now()),p_kind,1)
  on conflict(bucket,kind) do update set used=rapid_private.quotas.used+1 where rapid_private.quotas.used < p_max
  returning used into n;
  return n is not null;
 end;
$$;
create function rapid_private.record_event(p jsonb) returns boolean language plpgsql security definer set search_path='' as $$
 declare id uuid; visit uuid; k text; route text; src text;
 begin
  if not rapid_private.allowed_origin() or not (select settings.stats_enabled from rapid_private.settings as settings where settings.id) then return false; end if;
  if p is null or jsonb_typeof(p)<>'object' or octet_length(p::text)>800 then return false; end if;
  if exists(select 1 from jsonb_object_keys(p) as f(name) where name not in ('event_id','visit_id','kind','path','source')) then return false; end if;
  begin id:=(p->>'event_id')::uuid; visit:=(p->>'visit_id')::uuid; exception when invalid_text_representation then return false; end;
  k:=p->>'kind'; route:=p->>'path'; src:=p->>'source';
  if id is null or visit is null or k is null or src is null or
     k not in ('page_view','phone','whatsapp','form_open','form_submit') or src not in ('directo','interno','google','bing','duckduckgo','yahoo','facebook','instagram','whatsapp','otros')
     or not exists(select 1 from rapid_private.pages where path=route) then return false; end if;
  if exists(select 1 from rapid_private.events where event_id=id) then return true; end if;
  if not rapid_private.take_quota('events',1500) then return false; end if;
  if (select count(*) from rapid_private.events where visit_id=visit and received_at>now()-interval '1 day')>=150 then return false; end if;
  insert into rapid_private.events(event_id,visit_id,kind,path,source) values(id,visit,k,route,src) on conflict do nothing;
  return true;
 end;
$$;
create function rapid_private.record_lead(p jsonb) returns boolean language plpgsql security definer set search_path='' as $$
 declare id uuid; route text; prov text; loc text; tel text; svc text; det text; chan text; tim text; iss text; sc text;
 begin
  if not rapid_private.allowed_origin() or not (select settings.leads_enabled from rapid_private.settings as settings where settings.id) then return false; end if;
  if p is null or jsonb_typeof(p)<>'object' or octet_length(p::text)>5000 then return false; end if;
  if exists(select 1 from jsonb_object_keys(p) as f(name) where name not in ('lead_id','path','province','locality','phone','service','details','channels','timing','issue','scope')) then return false; end if;
  begin id:=(p->>'lead_id')::uuid; exception when invalid_text_representation then return false; end;
  route:=p->>'path'; prov:=p->>'province'; loc:=trim(p->>'locality'); tel:=trim(p->>'phone'); svc:=p->>'service';
  det:=coalesce(p->>'details',''); chan:=coalesce(p->>'channels',''); tim:=coalesce(p->>'timing',''); iss:=coalesce(p->>'issue',''); sc:=coalesce(p->>'scope','');
  if id is null or prov is null or svc is null or loc is null or tel is null or
     prov not in ('alava','asturias','avila','bizkaia','burgos','cantabria','guipuzcoa','guadalajara','la-rioja','leon','madrid','navarra','palencia','salamanca','segovia','soria','toledo','valladolid','zamora','francia') or
     svc not in ('tdt','porteros','videoporteros','parabolicas','tdt-satelite','amplificacion','cobertura-movil-servicio','tomas','mantenimiento','otros') or
     length(loc) not between 1 and 80 or length(tel) not between 6 and 35 or tel !~ '^[+0-9 ().-]+$' or length(regexp_replace(tel,'[^0-9]','','g')) < 6 or
     length(det)>800 or length(chan)>120 or length(tim)>60 or length(iss)>90 or length(sc)>60 or
     not exists(select 1 from rapid_private.pages where path=route) then return false; end if;
  if exists(select 1 from rapid_private.leads where lead_id=id) then return true; end if;
  if not rapid_private.take_quota('leads',40) then return false; end if;
  insert into rapid_private.leads(lead_id,path,province,locality,phone,service,details,channels,timing,issue,scope)
  values(id,route,prov,loc,tel,svc,det,chan,tim,iss,sc) on conflict do nothing;
  return true;
 end;
$$;
create function rapid_private.dashboard(p_start date,p_end date) returns jsonb language plpgsql security definer set search_path='' as $$
 declare first_at timestamptz; end_at timestamptz; prior_at timestamptz; days integer; result jsonb;
 begin
  if not rapid_private.is_owner() then raise exception 'Acceso no autorizado' using errcode='42501'; end if;
  if p_start is null or p_end is null or p_end<p_start or p_end-p_start>89 or p_end>(now() at time zone 'Europe/Madrid')::date then raise exception 'Intervalo no válido' using errcode='22023'; end if;
  days:=p_end-p_start+1;
  first_at:=p_start::timestamp at time zone 'Europe/Madrid'; end_at:=(p_end+1)::timestamp at time zone 'Europe/Madrid'; prior_at:=(p_start-days)::timestamp at time zone 'Europe/Madrid';
  with e as (select * from rapid_private.events where received_at>=prior_at and received_at<end_at),
  curr as (select * from e where received_at>=first_at),
  prev as (select * from e where received_at<first_at),
  entries as (select distinct on (visit_id) visit_id,path,source from curr where kind='page_view' order by visit_id,received_at,event_id),
  daily as (select (received_at at time zone 'Europe/Madrid')::date as day,
     count(distinct visit_id) filter(where kind='page_view') as visits, count(*) filter(where kind='page_view') as pages,
     count(*) filter(where kind='phone') as phone, count(*) filter(where kind='whatsapp') as whatsapp, count(*) filter(where kind='form_open') as form_open, count(*) filter(where kind='form_submit') as form_submit from curr group by 1),
  lead_days as (select (received_at at time zone 'Europe/Madrid')::date as day,count(*) as leads from rapid_private.leads where received_at>=first_at and received_at<end_at group by 1),
  span as (select p_start+i as day from generate_series(0,days-1) as g(i))
  select jsonb_build_object(
    'current',(select jsonb_build_object('visits',count(distinct visit_id) filter(where kind='page_view'),'pages',count(*) filter(where kind='page_view'),'phone',count(*) filter(where kind='phone'),'whatsapp',count(*) filter(where kind='whatsapp'),'form_open',count(*) filter(where kind='form_open'),'form_submit',count(*) filter(where kind='form_submit'),'leads',(select count(*) from rapid_private.leads where received_at>=first_at and received_at<end_at)) from curr),
    'previous',(select jsonb_build_object('visits',count(distinct visit_id) filter(where kind='page_view'),'pages',count(*) filter(where kind='page_view'),'phone',count(*) filter(where kind='phone'),'whatsapp',count(*) filter(where kind='whatsapp'),'form_open',count(*) filter(where kind='form_open'),'form_submit',count(*) filter(where kind='form_submit'),'leads',(select count(*) from rapid_private.leads where received_at>=prior_at and received_at<first_at)) from prev),
    'days',(select coalesce(jsonb_agg(jsonb_build_object('date',s.day,'visits',coalesce(d.visits,0),'pages',coalesce(d.pages,0),'phone',coalesce(d.phone,0),'whatsapp',coalesce(d.whatsapp,0),'form_open',coalesce(d.form_open,0),'form_submit',coalesce(d.form_submit,0),'leads',coalesce(l.leads,0)) order by s.day desc),'[]'::jsonb) from span s left join daily d using(day) left join lead_days l using(day)),
    'pages',(select coalesce(jsonb_agg(to_jsonb(t) order by t.n desc,t.path),'[]'::jsonb) from (select path,count(*) n from curr where kind='page_view' group by path order by n desc,path limit 30) t),
    'entries',(select coalesce(jsonb_agg(to_jsonb(t) order by t.n desc,t.path),'[]'::jsonb) from (select path,count(*) n from entries group by path order by n desc,path limit 30) t),
    'sources',(select coalesce(jsonb_agg(to_jsonb(t) order by t.n desc,t.source),'[]'::jsonb) from (select source,count(*) n from entries group by source order by n desc,source) t),
    'localities',(select coalesce(jsonb_agg(to_jsonb(t) order by t.pages+t.phone+t.whatsapp+t.form_submit desc,t.locality),'[]'::jsonb) from
      (select p.province,p.locality,count(*) filter(where c.kind='page_view') pages,count(*) filter(where c.kind='phone') phone,count(*) filter(where c.kind='whatsapp') whatsapp,count(*) filter(where c.kind='form_submit') form_submit from curr c join rapid_private.pages p on p.path=c.path where p.locality<>'' group by p.province,p.locality order by count(*) desc limit 100) t),
    'capture',(select jsonb_build_object('stats_enabled',stats_enabled,'leads_enabled',leads_enabled) from rapid_private.settings where id)
  ) into result;
  return result;
 end;
$$;
create function rapid_private.get_leads(p_day date,p_before timestamptz default null) returns jsonb language plpgsql security definer set search_path='' as $$
 begin
  if not rapid_private.is_owner() then raise exception 'Acceso no autorizado' using errcode='42501'; end if;
  if p_day is null or p_day>(now() at time zone 'Europe/Madrid')::date or p_day<(now() at time zone 'Europe/Madrid')::date-90 then raise exception 'Día fuera de retención' using errcode='22023'; end if;
  return (select coalesce(jsonb_agg(to_jsonb(x) order by x.received_at desc,x.lead_id),'[]'::jsonb) from
   (select lead_id,received_at,path,province,locality,phone,service,details,channels,timing,issue,scope from rapid_private.leads
    where received_at>=p_day::timestamp at time zone 'Europe/Madrid' and received_at<(p_day+1)::timestamp at time zone 'Europe/Madrid'
    and (p_before is null or received_at<p_before) order by received_at desc,lead_id limit 100) x);
 end;
$$;
create function rapid_private.purge_expired() returns void language plpgsql security definer set search_path='' as $$
 begin
  delete from rapid_private.events where received_at<now()-interval '90 days';
  delete from rapid_private.leads where received_at<now()-interval '90 days';
  delete from rapid_private.quotas where bucket<now()-interval '2 days';
 end;
$$;
revoke execute on all functions in schema rapid_private from public, anon, authenticated;
grant execute on function rapid_private.record_event(jsonb),rapid_private.record_lead(jsonb) to anon, authenticated;
grant execute on function rapid_private.dashboard(date,date),rapid_private.get_leads(date,timestamptz) to authenticated;
create function public.rapid_record_event(p jsonb) returns boolean language sql security invoker set search_path='' as $$ select rapid_private.record_event(p) $$;
create function public.rapid_record_lead(p jsonb) returns boolean language sql security invoker set search_path='' as $$ select rapid_private.record_lead(p) $$;
create function public.rapid_dashboard(p_start date,p_end date) returns jsonb language sql security invoker set search_path='' as $$ select rapid_private.dashboard(p_start,p_end) $$;
create function public.rapid_get_leads(p_day date,p_before timestamptz default null) returns jsonb language sql security invoker set search_path='' as $$ select rapid_private.get_leads(p_day,p_before) $$;
revoke all on function public.rapid_record_event(jsonb),public.rapid_record_lead(jsonb),public.rapid_dashboard(date,date),public.rapid_get_leads(date,timestamptz) from public,anon,authenticated;
grant execute on function public.rapid_record_event(jsonb),public.rapid_record_lead(jsonb) to anon,authenticated;
grant execute on function public.rapid_dashboard(date,date),public.rapid_get_leads(date,timestamptz) to authenticated;
