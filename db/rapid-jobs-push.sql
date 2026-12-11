-- Additive push channel. No existing notifications are re-enqueued.
create table rapid_jobs.push_devices (
 id uuid primary key default gen_random_uuid(),
 technician_id uuid not null references rapid_jobs.technicians(id) on delete restrict,
 user_id uuid not null references auth.users(id) on delete cascade,
 endpoint text not null unique check(length(endpoint) between 20 and 1500),
 p256dh text not null check(p256dh ~ '^[A-Za-z0-9_-]{87}$'),
 auth_key text not null check(auth_key ~ '^[A-Za-z0-9_-]{22}$'),
 created_at timestamptz not null default now(),
 active boolean not null default true
);
create table rapid_jobs.push_queue (
 id uuid primary key default gen_random_uuid(),
 assignment_id uuid not null references rapid_jobs.notification_queue(id) on delete cascade,
 device_id uuid not null references rapid_jobs.push_devices(id) on delete cascade,
 status text not null default 'pending' check(status in ('pending','sending','sent','failed','cancelled')),
 attempts int not null default 0, lease_token uuid, lease_until timestamptz,
 created_at timestamptz not null default now(),
 unique(assignment_id,device_id)
);
alter table rapid_jobs.push_devices enable row level security;
alter table rapid_jobs.push_queue enable row level security;
revoke all on rapid_jobs.push_devices,rapid_jobs.push_queue from public,anon,authenticated;
create index rapid_push_device_tech on rapid_jobs.push_devices(technician_id) where active;
create index rapid_push_pending on rapid_jobs.push_queue(created_at) where status in ('pending','failed','sending');
create function rapid_jobs.enqueue_push() returns trigger language plpgsql security definer set search_path='' as $$
begin
 insert into rapid_jobs.push_queue(assignment_id,device_id)
 select new.id,d.id from rapid_jobs.push_devices d join rapid_jobs.technicians t on t.id=d.technician_id
 where d.technician_id=new.technician_id and d.active and t.active and not t.activation_required and t.user_id=d.user_id
 on conflict do nothing;
 return new;
end $$;
revoke all on function rapid_jobs.enqueue_push() from public,anon,authenticated;
create trigger rapid_push_assignment after insert on rapid_jobs.notification_queue for each row execute function rapid_jobs.enqueue_push();
create function rapid_jobs.push_api(p_action text,p jsonb default '{}'::jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare t rapid_jobs.technicians; d rapid_jobs.push_devices; e text:=p->>'endpoint';
begin
 if rapid_jobs.role_id()<>'technician' then raise exception 'Acceso no autorizado' using errcode='42501'; end if;
 select * into t from rapid_jobs.technicians where user_id=auth.uid() and active and not activation_required for update;
 if not found then raise exception 'Acceso no autorizado' using errcode='42501'; end if;
 if p is null or jsonb_typeof(p)<>'object' or octet_length(p::text)>3500 then raise exception 'Datos no válidos' using errcode='22023'; end if;
 if p_action='status' then return jsonb_build_object('active',exists(select 1 from rapid_jobs.push_devices where technician_id=t.id and user_id=t.user_id and endpoint=e and active)); end if;
 if p_action='remove' then
  update rapid_jobs.push_devices set active=false where technician_id=t.id and user_id=t.user_id and endpoint=e returning * into d;
  if found then update rapid_jobs.push_queue set status='cancelled',lease_token=null,lease_until=null where device_id=d.id and status in ('pending','failed','sending'); end if;
  return jsonb_build_object('ok',true);
 end if;
 if p_action='register' then
  if e is null or length(e)>1500 or e !~ '^https://(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|web\.push\.apple\.com|[a-z0-9-]+\.notify\.windows\.com)/[A-Za-z0-9_./~%:+-]+$'
     or coalesce(p->>'p256dh','') !~ '^[A-Za-z0-9_-]{87}$' or coalesce(p->>'auth','') !~ '^[A-Za-z0-9_-]{22}$' then raise exception 'Dispositivo no compatible' using errcode='22023'; end if;
  select * into d from rapid_jobs.push_devices where endpoint=e for update;
  if found and d.user_id<>t.user_id then raise exception 'Este dispositivo está vinculado a otra cuenta' using errcode='22023'; end if;
  if (d.id is null or not d.active) and (select count(*) from rapid_jobs.push_devices where technician_id=t.id and active)>=5 then raise exception 'Máximo de cinco dispositivos' using errcode='22023'; end if;
  insert into rapid_jobs.push_devices(technician_id,user_id,endpoint,p256dh,auth_key) values(t.id,t.user_id,e,p->>'p256dh',p->>'auth')
  on conflict(endpoint) do update set p256dh=excluded.p256dh,auth_key=excluded.auth_key,active=true where rapid_jobs.push_devices.user_id=excluded.user_id and rapid_jobs.push_devices.technician_id=excluded.technician_id;
  if not found then raise exception 'Dispositivo no disponible' using errcode='22023'; end if;
  return jsonb_build_object('ok',true);
 end if;
 raise exception 'Operación no válida' using errcode='22023';
end $$;
revoke all on function rapid_jobs.push_api(text,jsonb) from public,anon,authenticated;
grant execute on function rapid_jobs.push_api(text,jsonb) to authenticated;
create function public.rapid_jobs_push_api(p_action text,p jsonb default '{}'::jsonb) returns jsonb
language sql security invoker set search_path='' as $$select rapid_jobs.push_api(p_action,p)$$;
revoke all on function public.rapid_jobs_push_api(text,jsonb) from public,anon,authenticated;
grant execute on function public.rapid_jobs_push_api(text,jsonb) to authenticated;
create function rapid_jobs.push_service(p_action text,p jsonb default '{}'::jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare k jsonb; q rapid_jobs.push_queue; d rapid_jobs.push_devices; n bigint;
begin
 if p_action in ('keys','init') then
  perform pg_catalog.pg_advisory_xact_lock(411121564);
  select decrypted_secret::jsonb into k from vault.decrypted_secrets where name='rapid_jobs_vapid_v1';
  if k is null and p_action='init' then
   if coalesce(p->>'publicKey','') !~ '^[A-Za-z0-9_-]{87}$' or coalesce(p->>'privateKey','') !~ '^[A-Za-z0-9_-]{43}$' then raise exception 'Clave no válida'; end if;
   perform vault.create_secret(p::text,'rapid_jobs_vapid_v1','Antenas Rapid Web Push signing key');
   k:=p;
  end if;
  return k;
 end if;
 if p_action='claim' then
  select pq.* into q from rapid_jobs.push_queue pq join rapid_jobs.notification_queue a on a.id=pq.assignment_id
  join rapid_jobs.jobs j on j.id=a.job_id join rapid_jobs.push_devices pd on pd.id=pq.device_id
  join rapid_jobs.technicians t on t.id=pd.technician_id
  where pq.created_at>now()-interval '24 hours' and pq.attempts<3
  and (pq.status in ('pending','failed') or (pq.status='sending' and pq.lease_until<now()))
  and (pq.lease_until is null or pq.lease_until<now()) and a.technician_id=pd.technician_id and t.active and not t.activation_required
  and pd.active and pd.user_id=t.user_id and a.status<>'cancelled' and j.technician_id=t.id and j.state not in ('cancelado','cerrado')
  and not exists(select 1 from rapid_jobs.notification_queue newer where newer.job_id=a.job_id and newer.assignment_revision>a.assignment_revision)
  order by pq.created_at,pq.id limit 1 for update of pq skip locked;
  if not found then return null; end if;
  update rapid_jobs.push_queue set status='sending',attempts=attempts+1,lease_token=gen_random_uuid(),lease_until=now()+interval '2 minutes' where id=q.id returning * into q;
  select * into d from rapid_jobs.push_devices where id=q.device_id;
  select j.number into n from rapid_jobs.jobs j join rapid_jobs.notification_queue a on a.job_id=j.id where a.id=q.assignment_id;
  return jsonb_build_object('id',q.id,'lease_token',q.lease_token,'number',n,'endpoint',d.endpoint,'p256dh',d.p256dh,'auth',d.auth_key);
 end if;
 if p_action='result' then
  update rapid_jobs.push_queue set status=case when p->>'result'='sent' then 'sent' when p->>'result'='expired' then 'cancelled' else 'failed' end,
    lease_until=case when p->>'result'='failed' then now()+interval '2 minutes' else null end,lease_token=null
  where id=(p->>'id')::uuid and lease_token=(p->>'lease_token')::uuid and status='sending' returning * into q;
  if found and p->>'result'='expired' then update rapid_jobs.push_devices set active=false where id=q.device_id; end if;
  return jsonb_build_object('ok',q.id is not null);
 end if;
 if p_action='counts' then
  return (select coalesce(jsonb_object_agg(technician_id,device_count),'{}') from (select pd.technician_id,count(*) device_count from rapid_jobs.push_devices pd join rapid_jobs.technicians t on t.id=pd.technician_id where pd.active and t.active and t.user_id=pd.user_id and not t.activation_required group by pd.technician_id) x);
 end if;
 raise exception 'Operación no válida';
end $$;
revoke all on function rapid_jobs.push_service(text,jsonb) from public,anon,authenticated;
grant usage on schema rapid_jobs to service_role;
grant execute on function rapid_jobs.push_service(text,jsonb) to service_role;
create function public.rapid_jobs_push_service(p_action text,p jsonb default '{}'::jsonb) returns jsonb
language sql security invoker set search_path='' as $$select rapid_jobs.push_service(p_action,p)$$;
revoke all on function public.rapid_jobs_push_service(text,jsonb) from public,anon,authenticated;
grant execute on function public.rapid_jobs_push_service(text,jsonb) to service_role;
