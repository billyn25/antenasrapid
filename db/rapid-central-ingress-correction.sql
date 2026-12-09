create or replace function rapid_private.record_event(p jsonb) returns boolean language plpgsql security definer set search_path='' as $$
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
create or replace function rapid_private.record_lead(p jsonb) returns boolean language plpgsql security definer set search_path='' as $$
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
