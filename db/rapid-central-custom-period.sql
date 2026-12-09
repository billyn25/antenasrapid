create or replace function rapid_private.dashboard(p_start date,p_end date) returns jsonb language plpgsql security definer set search_path='' as $$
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
