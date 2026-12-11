-- Draft migration: additive, separate from rapid_private and Parte Digital.
-- Apply only after permission-isolation tests and coordinated release.
create schema rapid_jobs;
revoke all on schema rapid_jobs from public,anon,authenticated;
grant usage on schema rapid_jobs to authenticated;
create table rapid_jobs.technicians (
 id uuid primary key default gen_random_uuid(),
 user_id uuid unique references auth.users(id) on delete set null,
 name text not null check(length(name) between 1 and 120),
 email text not null unique check(length(email) between 3 and 254),
 phone text not null default '' check(length(phone)<=35),
 zones text not null default '' check(length(zones)<=500),
 active boolean not null default true,
 invited_at timestamptz, activation_required boolean not null default false, invitation_status text not null default 'none' check(invitation_status in ('none','sent','failed','established')),
 created_at timestamptz not null default now()
);
create table rapid_jobs.jobs (
 id uuid primary key default gen_random_uuid(), number bigint generated always as identity unique,
 lead_id uuid unique, source text not null default 'manual' check(source in ('manual','web','telefono','whatsapp')),
 customer text not null default '' check(length(customer)<=160),
 phone text not null check(length(phone)<=35),
 address text not null default '' check(length(address)<=400),
 locality text not null check(length(locality) between 1 and 120),
 service text not null check(length(service) between 1 and 100),
 description text not null default '' check(length(description)<=4000),
 priority text not null default 'normal' check(priority in ('normal','urgente')),
 technician_id uuid references rapid_jobs.technicians(id) on delete restrict,
 state text not null default 'pendiente' check(state in ('pendiente','asignado','aceptado','concertado','en_curso','material','cliente','terminado','cerrado','cancelado')),
 appointment timestamptz,
 work_done text not null default '' check(length(work_done)<=4000),
 material_detail text not null default '' check(length(material_detail)<=4000),
 transport_cents bigint not null default 0 check(transport_cents between 0 and 100000000),
 material_cents bigint not null default 0 check(material_cents between 0 and 100000000),
 labor_cents bigint not null default 0 check(labor_cents between 0 and 100000000),
 extra_cents bigint not null default 0 check(extra_cents between 0 and 100000000),
 client_total_cents bigint generated always as (transport_cents+material_cents+labor_cents+extra_cents) stored,
 tech_total_cents bigint not null default 0 check(tech_total_cents between 0 and 100000000),
 payment_state text not null default 'pendiente' check(payment_state in ('pendiente','parcial','cobrado','no_procede')),
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 revision integer not null default 1, completed_at timestamptz
);
create index rapid_jobs_assigned_idx on rapid_jobs.jobs(technician_id, updated_at desc);
create table rapid_jobs.history (
 id bigint generated always as identity primary key,
 job_id uuid not null references rapid_jobs.jobs(id) on delete restrict,
 actor uuid not null, at timestamptz not null default now(),
 kind text not null, previous_state text, new_state text,
 previous_values jsonb, new_values jsonb
);
create table rapid_jobs.notification_queue (
 id uuid primary key default gen_random_uuid(),
 job_id uuid not null references rapid_jobs.jobs(id) on delete restrict,
 technician_id uuid not null references rapid_jobs.technicians(id) on delete restrict,
 assignment_revision integer not null,
 status text not null default 'pending' check(status in ('pending','sending','sent','failed','cancelled')),
 attempts integer not null default 0, lease_until timestamptz, lease_token uuid, sent_at timestamptz,
 created_at timestamptz not null default now(),
 unique(job_id,assignment_revision)
);
alter table rapid_jobs.technicians enable row level security;
alter table rapid_jobs.jobs enable row level security;
alter table rapid_jobs.history enable row level security;
alter table rapid_jobs.notification_queue enable row level security;
revoke all on all tables in schema rapid_jobs from public,anon,authenticated;
revoke all on all sequences in schema rapid_jobs from public,anon,authenticated;

create function rapid_jobs.role_id() returns text language sql stable security definer set search_path='' as $$
 select case
  when rapid_private.is_owner() then 'admin'
  when auth.uid() is not null
    and exists(select 1 from auth.sessions s where s.user_id=auth.uid() and s.id::text=auth.jwt()->>'session_id')
    and exists(select 1 from rapid_jobs.technicians t where t.user_id=auth.uid() and t.active)
  then 'technician'
  else 'none' end
$$;
create function rapid_jobs.audit_values(j rapid_jobs.jobs) returns jsonb language sql immutable security invoker set search_path='' as $$
 select jsonb_build_object('technician_id',j.technician_id,'transport_cents',j.transport_cents,'material_cents',j.material_cents,'labor_cents',j.labor_cents,'extra_cents',j.extra_cents,'client_total_cents',j.client_total_cents,'tech_total_cents',j.tech_total_cents,'payment_state',j.payment_state,'appointment',j.appointment)
$$;
create function rapid_jobs.api(p_action text,p jsonb default '{}'::jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare role_name text:=rapid_jobs.role_id(); technician uuid; old_job rapid_jobs.jobs; job rapid_jobs.jobs;
  t rapid_jobs.technicians; target uuid; action_id uuid; next_state text; lead rapid_private.leads; email_value text;
begin
 if role_name='none' then raise exception 'Acceso no autorizado' using errcode='42501'; end if;
 if p is null or jsonb_typeof(p)<>'object' or octet_length(p::text)>25000 then raise exception 'Datos no válidos' using errcode='22023'; end if;
 select id into technician from rapid_jobs.technicians where user_id=auth.uid() and active;
 if p_action='role' then return jsonb_build_object('role',role_name,'activation_required',coalesce((select tx.activation_required from rapid_jobs.technicians tx where tx.id=technician),false)); end if;
 if p_action='finish_activation' and role_name='technician' then
  update rapid_jobs.technicians set activation_required=false,invitation_status='established' where id=technician and active;
  return jsonb_build_object('ok',found);
 end if;
 if p_action='list' then
  if role_name='admin' then
   return jsonb_build_object('role',role_name,'jobs',(select coalesce(jsonb_agg(to_jsonb(j) || jsonb_build_object('email_status',(select q.status from rapid_jobs.notification_queue q where q.job_id=j.id order by q.assignment_revision desc limit 1)) order by j.updated_at desc),'[]') from (select * from rapid_jobs.jobs order by updated_at desc limit 1000) j),'technicians',(select coalesce(jsonb_agg((to_jsonb(t2) - 'user_id') || jsonb_build_object('linked',t2.user_id is not null) order by t2.name),'[]') from rapid_jobs.technicians t2));
  end if;
  return jsonb_build_object('role',role_name,'jobs',(select coalesce(jsonb_agg(to_jsonb(j) - 'lead_id' order by j.updated_at desc),'[]') from (select * from rapid_jobs.jobs where technician_id=technician and state<>'cancelado' order by updated_at desc limit 1000) j),'technicians','[]'::jsonb);
 end if;
 if p_action='history' then
  action_id:=(p->>'id')::uuid;
  if not exists(select 1 from rapid_jobs.jobs j where j.id=action_id and (role_name='admin' or (j.technician_id=technician and j.state<>'cancelado'))) then raise exception 'Acceso no autorizado' using errcode='42501'; end if;
  -- Technician sees only their own events, not details from a previous assignee.
  return (select coalesce(jsonb_agg(jsonb_build_object('at',h.at,'kind',h.kind,'previous_state',h.previous_state,'new_state',h.new_state,'previous_values',case when role_name='admin' then h.previous_values else null end,'new_values',case when role_name='admin' then h.new_values else null end) order by h.at desc,h.id desc),'[]') from rapid_jobs.history h where h.job_id=action_id and (role_name='admin' or h.actor=auth.uid()));
 end if;
 if p_action='add_technician' and role_name='admin' then
  email_value:=lower(trim(p->>'email'));
  if email_value !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' then raise exception 'Correo no válido' using errcode='22023'; end if;
  insert into rapid_jobs.technicians(name,email,phone,zones) values(trim(p->>'name'),email_value,coalesce(p->>'phone',''),coalesce(p->>'zones','')) returning * into t;
  return (to_jsonb(t)-'user_id') || jsonb_build_object('linked',t.user_id is not null);
 end if;
 if p_action='link_technician' and role_name='admin' then
  action_id:=(p->>'id')::uuid;
  select * into t from rapid_jobs.technicians where id=action_id for update;
  if not found then raise exception 'No existe antenista' using errcode='22023'; end if;
  select u.id into target from auth.users u where lower(u.email)=t.email and u.email_confirmed_at is not null and not exists(select 1 from rapid_private.owners o where o.user_id=u.id);
  if t.activation_required then raise exception 'Usa la invitación para activar la cuenta' using errcode='22023'; end if;
  if target is null then raise exception 'Cuenta pendiente de alta o confirmación' using errcode='22023'; end if;
  update rapid_jobs.technicians set user_id=target,activation_required=false,invitation_status='established' where id=t.id returning * into t;
  return (to_jsonb(t)-'user_id') || jsonb_build_object('linked',true);
 end if;
 if p_action='set_technician_active' and role_name='admin' then
  action_id:=(p->>'id')::uuid;
  update rapid_jobs.technicians set active=(p->>'active')::boolean where id=action_id returning * into t;
  if not found then raise exception 'No existe antenista' using errcode='22023'; end if;
  if not t.active then update rapid_jobs.notification_queue set status='cancelled' where technician_id=t.id and status in ('pending','failed','sending'); end if;
  return (to_jsonb(t)-'user_id') || jsonb_build_object('linked',t.user_id is not null);
 end if;
 if p_action='create' and role_name='admin' then
  target:=nullif(p->>'technician_id','')::uuid;
  if target is not null and not exists(select 1 from rapid_jobs.technicians where id=target and active) then raise exception 'Antenista no activo' using errcode='22023'; end if;
  action_id:=nullif(p->>'lead_id','')::uuid;
  if action_id is not null then
   select * into lead from rapid_private.leads where lead_id=action_id;
   if not found then raise exception 'Consulta no disponible' using errcode='22023'; end if;
  end if;
  insert into rapid_jobs.jobs(lead_id,source,customer,phone,address,locality,service,description,priority,technician_id,state,appointment)
  values(action_id,case when action_id is not null then 'web' else coalesce(p->>'source','manual') end,coalesce(p->>'customer',''),
   coalesce(nullif(p->>'phone',''),lead.phone,''),coalesce(p->>'address',''),coalesce(nullif(p->>'locality',''),lead.locality),coalesce(nullif(p->>'service',''),lead.service),
   coalesce(nullif(p->>'description',''),lead.details,''),coalesce(p->>'priority','normal'),target,case when target is null then 'pendiente' else 'asignado' end,nullif(p->>'appointment','')::timestamptz)
  returning * into job;
  insert into rapid_jobs.history(job_id,actor,kind,new_state,new_values) values(job.id,auth.uid(),'creado',job.state,rapid_jobs.audit_values(job));
  if target is not null then insert into rapid_jobs.notification_queue(job_id,technician_id,assignment_revision) values(job.id,target,job.revision); end if;
  return to_jsonb(job);
 end if;
 if p_action in ('assign','update','edit','close','reopen','cancel') then
  action_id:=(p->>'id')::uuid;
  select * into old_job from rapid_jobs.jobs j where j.id=action_id and (role_name='admin' or (j.technician_id=technician and j.state not in ('cancelado','cerrado'))) for update;
  if not found then raise exception 'Acceso no autorizado' using errcode='42501'; end if;
  if (p->>'revision')::int is distinct from old_job.revision then raise exception 'El aviso cambió. Actualiza antes de guardar.' using errcode='40001'; end if;
  if p_action='assign' and role_name='admin' then
   if old_job.state in ('cerrado','cancelado') then raise exception 'Reabre primero el aviso' using errcode='22023'; end if;
   target:=nullif(p->>'technician_id','')::uuid;
   if target is not null and not exists(select 1 from rapid_jobs.technicians where id=target and active) then raise exception 'Antenista no activo' using errcode='22023'; end if;
   if target is not distinct from old_job.technician_id then return to_jsonb(old_job); end if;
   if old_job.work_done<>'' or old_job.material_detail<>'' or old_job.client_total_cents<>0 or old_job.tech_total_cents<>0 then
    raise exception 'Este aviso tiene intervención o importes. Crea un segundo aviso para otro antenista y conserva el historial.' using errcode='22023';
   end if;
   update rapid_jobs.jobs set technician_id=target,state=case when target is null then 'pendiente' else 'asignado' end,revision=revision+1,updated_at=now() where id=action_id returning * into job;
   update rapid_jobs.notification_queue set status='cancelled' where job_id=job.id and status in ('pending','failed','sending');
   if target is not null then insert into rapid_jobs.notification_queue(job_id,technician_id,assignment_revision) values(job.id,target,job.revision); end if;
  elsif p_action='edit' and role_name='admin' then
   if old_job.state in ('cerrado','cancelado') then raise exception 'Reabre primero el aviso' using errcode='22023'; end if;
   update rapid_jobs.jobs set customer=coalesce(p->>'customer',customer),phone=coalesce(p->>'phone',phone),address=coalesce(p->>'address',address),
    locality=coalesce(p->>'locality',locality),service=coalesce(p->>'service',service),description=coalesce(p->>'description',description),priority=coalesce(p->>'priority',priority),
    revision=revision+1,updated_at=now() where id=action_id returning * into job;
  elsif p_action='update' then
   if old_job.state in ('cerrado','cancelado') then raise exception 'Aviso cerrado' using errcode='22023'; end if;
   next_state:=coalesce(p->>'state',old_job.state);
   if next_state not in ('pendiente','asignado','aceptado','concertado','en_curso','material','cliente','terminado') or (role_name='technician' and next_state in ('pendiente','asignado')) then raise exception 'Estado no válido' using errcode='22023'; end if;
   if old_job.technician_id is null and next_state<>'pendiente' then raise exception 'Asigna un antenista primero' using errcode='22023'; end if;
   if next_state='terminado' and length(trim(coalesce(p->>'work_done',old_job.work_done)))=0 then raise exception 'Describe el trabajo realizado' using errcode='22023'; end if;
   update rapid_jobs.jobs set state=next_state,appointment=case when p?'appointment' then nullif(p->>'appointment','')::timestamptz else appointment end,
   work_done=coalesce(p->>'work_done',work_done),material_detail=coalesce(p->>'material_detail',material_detail),transport_cents=coalesce((p->>'transport_cents')::bigint,transport_cents),
   material_cents=coalesce((p->>'material_cents')::bigint,material_cents),labor_cents=coalesce((p->>'labor_cents')::bigint,labor_cents),
   extra_cents=coalesce((p->>'extra_cents')::bigint,extra_cents),tech_total_cents=coalesce((p->>'tech_total_cents')::bigint,tech_total_cents),payment_state=coalesce(p->>'payment_state',payment_state),
   completed_at=case when next_state='terminado' then coalesce(completed_at,now()) else null end,revision=revision+1,updated_at=now()
   where id=action_id returning * into job;
  elsif p_action in ('close','reopen','cancel') and role_name='admin' then
   if p_action='close' and old_job.state<>'terminado' then raise exception 'El trabajo todavía no está terminado' using errcode='22023'; end if;
   if p_action='reopen' and old_job.state not in ('cerrado','cancelado','terminado') then raise exception 'El aviso ya está abierto' using errcode='22023'; end if;
   next_state:=case p_action when 'close' then 'cerrado' when 'cancel' then 'cancelado' else case when old_job.technician_id is null then 'pendiente' else 'asignado' end end;
   update rapid_jobs.jobs set state=next_state,revision=revision+1,updated_at=now(),completed_at=case when next_state='cerrado' then completed_at else null end where id=action_id returning * into job;
   if p_action='cancel' then update rapid_jobs.notification_queue set status='cancelled' where job_id=job.id and status in ('pending','failed','sending'); end if;
  else raise exception 'Acceso no autorizado' using errcode='42501'; end if;
  insert into rapid_jobs.history(job_id,actor,kind,previous_state,new_state,previous_values,new_values) values(job.id,auth.uid(),p_action,old_job.state,job.state,rapid_jobs.audit_values(old_job),rapid_jobs.audit_values(job));
  return to_jsonb(job);
 end if;
 raise exception 'Acceso no autorizado' using errcode='42501';
end $$;
revoke all on all functions in schema rapid_jobs from public,anon,authenticated;
grant execute on function rapid_jobs.api(text,jsonb) to authenticated;
create function public.rapid_jobs_api(p_action text,p jsonb default '{}'::jsonb) returns jsonb language sql security invoker set search_path='' as $$select rapid_jobs.api(p_action,p)$$;
revoke all on function public.rapid_jobs_api(text,jsonb) from public,anon,authenticated;
grant execute on function public.rapid_jobs_api(text,jsonb) to authenticated;

-- Mail and account provisioning are server-side only. This function is not
-- executable by a browser user, even an authenticated technician or owner.
create function rapid_jobs.mail_service(p_action text,p jsonb default '{}'::jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare t rapid_jobs.technicians; u auth.users; q rapid_jobs.notification_queue; j rapid_jobs.jobs; target uuid;
begin
 if p_action='invite_lookup' then
  select * into t from rapid_jobs.technicians where id=(p->>'id')::uuid and active;
  if not found then raise exception 'Antenista no disponible' using errcode='22023'; end if;
  select * into u from auth.users where lower(email)=t.email;
  if found and exists(select 1 from rapid_private.owners where user_id=u.id) then raise exception 'La cuenta administradora no puede darse de alta como técnico' using errcode='22023'; end if;
  return jsonb_build_object('id',t.id,'email',t.email,'name',t.name,'linked_user_id',t.user_id,'existing_user_id',u.id,'confirmed',u.email_confirmed_at is not null,'invitation_status',t.invitation_status,'activation_required',t.activation_required,'invited_at',t.invited_at);
 elsif p_action='bind' then
  select * into t from rapid_jobs.technicians where id=(p->>'id')::uuid and active for update;
  if not found then raise exception 'Antenista no disponible' using errcode='22023'; end if;
  target:=(p->>'user_id')::uuid;
  if not exists(select 1 from auth.users where id=target and lower(email)=t.email) or exists(select 1 from rapid_private.owners where user_id=target) or (t.user_id is not null and t.user_id<>target) then raise exception 'Cuenta no válida' using errcode='42501'; end if;
  update rapid_jobs.technicians set user_id=target,activation_required=coalesce((p->>'activation_required')::boolean,t.activation_required),invitation_status=coalesce(p->>'status','none') where id=t.id;
  return jsonb_build_object('bound',true);
 elsif p_action='invite_result' then
  update rapid_jobs.technicians set invitation_status=p->>'status',invited_at=case when p->>'status'='sent' then now() else invited_at end where id=(p->>'id')::uuid and active;
  return jsonb_build_object('ok',found);
 elsif p_action='claim' then
  -- The queue is idempotent per assignment revision; canceled/reassigned work
  -- cannot produce a new notification. Only linked, active profiles qualify.
  select q1.* into q
  from rapid_jobs.notification_queue q1 join rapid_jobs.jobs j1 on j1.id=q1.job_id join rapid_jobs.technicians t1 on t1.id=q1.technician_id
  where (q1.status='pending' or q1.status='failed' or (q1.status='sending' and q1.lease_until<now()))
    and q1.attempts<5 and j1.technician_id=q1.technician_id and j1.state not in ('cancelado','cerrado') and t1.active and t1.user_id is not null
    and q1.created_at>now()-interval '23 hours'
  order by q1.created_at for update of q1 skip locked limit 1;
  if not found then return null; end if;
  update rapid_jobs.notification_queue set status='sending',attempts=attempts+1,lease_until=now()+interval '2 minutes',lease_token=gen_random_uuid() where id=q.id returning * into q;
  select * into t from rapid_jobs.technicians where id=q.technician_id;
  select * into j from rapid_jobs.jobs where id=q.job_id;
  return jsonb_build_object('id',q.id,'lease_token',q.lease_token,'email',t.email,'number',j.number);
 elsif p_action='result' then
  update rapid_jobs.notification_queue set status=case when (p->>'sent')::boolean then 'sent' else 'failed' end,
   sent_at=case when (p->>'sent')::boolean then now() else null end,lease_until=null,lease_token=null
   where id=(p->>'id')::uuid and lease_token=(p->>'lease_token')::uuid and status='sending';
  return jsonb_build_object('ok',found);
 end if;
 raise exception 'Operación no autorizada' using errcode='42501';
end $$;
revoke all on function rapid_jobs.mail_service(text,jsonb) from public,anon,authenticated;
grant usage on schema rapid_jobs to service_role;
grant execute on function rapid_jobs.mail_service(text,jsonb) to service_role;
create function public.rapid_jobs_mail_service(p_action text,p jsonb default '{}'::jsonb) returns jsonb language sql security invoker set search_path='' as $$select rapid_jobs.mail_service(p_action,p)$$;
revoke all on function public.rapid_jobs_mail_service(text,jsonb) from public,anon,authenticated;
grant execute on function public.rapid_jobs_mail_service(text,jsonb) to service_role;
