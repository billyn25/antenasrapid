-- Monthly receipts are accounting records only; no funds are transferred.
create table rapid_jobs.commission_batches (
 id uuid primary key, technician_id uuid not null references rapid_jobs.technicians(id) on delete restrict,
 period date not null check (extract(day from period)=1), payment_date date not null,
 amount_cents bigint not null check (amount_cents>0 and amount_cents<=300000000000),
 recorded_by uuid not null, recorded_at timestamptz not null default now(),
 voided_by uuid, voided_at timestamptz
);
create table rapid_jobs.commission_allocations (
 batch_id uuid not null references rapid_jobs.commission_batches(id) on delete restrict,
 job_id uuid not null references rapid_jobs.jobs(id) on delete restrict,
 amount_cents bigint not null check(amount_cents between 1 and 30000000), primary key(batch_id,job_id)
);
alter table rapid_jobs.commission_batches enable row level security;
alter table rapid_jobs.commission_allocations enable row level security;
revoke all on rapid_jobs.commission_batches,rapid_jobs.commission_allocations from public,anon,authenticated;
create index rapid_commission_batches_tech_period on rapid_jobs.commission_batches(technician_id,period,recorded_at desc);
create index rapid_commission_allocations_job on rapid_jobs.commission_allocations(job_id);
-- Retain an auditable receipt for any payments already marked in the preceding version.
lock table rapid_jobs.commission_receipts in share row exclusive mode;
with old as (
 select gen_random_uuid() as batch_id,r.job_id,r.paid_cents,r.recorded_by,r.recorded_at,j.technician_id,
 date_trunc('month',coalesce(j.completed_at,j.created_at) at time zone 'Europe/Madrid')::date as period
 from rapid_jobs.commission_receipts r join rapid_jobs.jobs j on j.id=r.job_id
 where r.paid_cents>0 and j.technician_id is not null
), inserted as (
 insert into rapid_jobs.commission_batches(id,technician_id,period,payment_date,amount_cents,recorded_by,recorded_at)
 select batch_id,technician_id,period,(recorded_at at time zone 'Europe/Madrid')::date,paid_cents,recorded_by,recorded_at from old
 returning id
)
insert into rapid_jobs.commission_allocations(batch_id,job_id,amount_cents)
select o.batch_id,o.job_id,o.paid_cents from old o join inserted i on i.id=o.batch_id;

create function rapid_jobs.settlement_api(p_action text,p jsonb default '{}'::jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare access_role text:=rapid_jobs.role_id(); tech uuid; period_start date; period_end timestamptz;
 today_local date:=(now() at time zone 'Europe/Madrid')::date; paid_on date; amount bigint; remaining bigint; v_pending bigint;
 v_batch_id uuid; v_batch rapid_jobs.commission_batches; item record; previous bigint; applied bigint;
begin
 if access_role not in ('admin','technician') then raise exception 'Acceso no autorizado' using errcode='42501'; end if;
 if p is null or jsonb_typeof(p)<>'object' or octet_length(p::text)>6000 then raise exception 'Datos no válidos' using errcode='22023'; end if;
 if access_role='technician' then
  if p_action<>'settlement_data' then raise exception 'Acceso no autorizado' using errcode='42501'; end if;
  select id into tech from rapid_jobs.technicians where user_id=auth.uid() and active and not activation_required;
  if tech is null then raise exception 'Acceso no autorizado' using errcode='42501'; end if;
 else tech:=nullif(p->>'technician_id','')::uuid; end if;
 if p_action='settlement_void' then
  select * into v_batch from rapid_jobs.commission_batches where id=(p->>'id')::uuid;
  if not found then raise exception 'Pago no disponible' using errcode='22023'; end if;
  perform 1 from rapid_jobs.technicians where id=v_batch.technician_id for update;
  select * into v_batch from rapid_jobs.commission_batches where id=v_batch.id for update;
  if v_batch.voided_at is not null then return jsonb_build_object('id',v_batch.id,'voided',true); end if;
  perform 1 from rapid_jobs.jobs j join rapid_jobs.commission_allocations a on a.job_id=j.id where a.batch_id=v_batch.id order by j.id for update of j;
  for item in select a.job_id,a.amount_cents from rapid_jobs.commission_allocations a where a.batch_id=v_batch.id order by a.job_id loop
   select paid_cents into previous from rapid_jobs.commission_receipts where job_id=item.job_id;
   if previous is null or previous<item.amount_cents then raise exception 'Liquidación incongruente, revisa el historial' using errcode='22023'; end if;
   update rapid_jobs.commission_receipts set paid_cents=previous-item.amount_cents,recorded_at=now(),recorded_by=auth.uid() where job_id=item.job_id;
   insert into rapid_jobs.history(job_id,actor,kind,previous_values,new_values) values(item.job_id,auth.uid(),'settlement_void',jsonb_build_object('commission_paid_cents',previous),jsonb_build_object('commission_paid_cents',previous-item.amount_cents,'batch_id',v_batch.id));
  end loop;
  update rapid_jobs.commission_batches set voided_at=now(),voided_by=auth.uid() where id=v_batch.id;
  return jsonb_build_object('id',v_batch.id,'voided',true);
 end if;
 if coalesce(p->>'month','') !~ '^20[0-9]{2}-(0[1-9]|1[0-2])$' then raise exception 'Mes no válido' using errcode='22023'; end if;
 period_start:=((p->>'month')||'-01')::date;
 if period_start>date_trunc('month',today_local)::date then raise exception 'No se puede consultar un mes futuro' using errcode='22023'; end if;
 period_end:=((period_start+interval '1 month')::timestamp at time zone 'Europe/Madrid');
 if p_action='settlement_data' then
  return (with scoped as (
    select j.id,j.number,j.locality,j.technician_id,t.name as technician,j.completed_at,
    j.labor_cents,case when j.state in ('terminado','cerrado') and j.completed_at is not null and j.payment_state<>'no_procede' then (j.labor_cents*30+50)/100 else 0 end as commission,
    coalesce(r.paid_cents,0) as paid,
    coalesce(j.completed_at,j.created_at) as work_date
    from rapid_jobs.jobs j join rapid_jobs.technicians t on t.id=j.technician_id left join rapid_jobs.commission_receipts r on r.job_id=j.id
    where (tech is null or j.technician_id=tech) and coalesce(j.completed_at,j.created_at)<period_end
  ), amounts as (
   select *,greatest(commission-paid,0) as pending,greatest(paid-commission,0) as adjustment,
   case when work_date >= (period_start::timestamp at time zone 'Europe/Madrid') then 'month' else 'previous' end as band
   from scoped where commission>0 or paid>0
  ), visible as (
   select * from amounts where band='month' or pending>0 or adjustment>0
  ), summaries as (
   select technician_id, technician,
    coalesce(sum(commission) filter(where band='month'),0) as month_commission,
    coalesce(sum(paid) filter(where band='month'),0) as month_paid,
    coalesce(sum(pending) filter(where band='previous'),0) as previous_pending,
    coalesce(sum(pending),0) as pending,
    coalesce(sum(adjustment),0) as adjustment
   from amounts group by technician_id,technician
  ), batches as (
   select b.id,b.technician_id,t.name as technician,b.period,b.payment_date,b.amount_cents,b.recorded_at,b.voided_at,
   (select coalesce(jsonb_agg(jsonb_build_object('number',j.number,'amount_cents',a.amount_cents) order by j.number),'[]') from rapid_jobs.commission_allocations a join rapid_jobs.jobs j on j.id=a.job_id where a.batch_id=b.id) as allocations
   from rapid_jobs.commission_batches b join rapid_jobs.technicians t on t.id=b.technician_id
   where b.period=period_start and (tech is null or b.technician_id=tech)
  )
  select jsonb_build_object('summaries',coalesce((select jsonb_agg(to_jsonb(s) order by technician) from summaries s),'[]'),
    'jobs',coalesce((select jsonb_agg(to_jsonb(v) order by work_date,number) from visible v),'[]'),
    'batches',coalesce((select jsonb_agg(to_jsonb(batches) order by recorded_at desc) from batches),'[]'),
    'technicians',coalesce((select jsonb_agg(jsonb_build_object('id',t.id,'name',t.name) order by t.name) from rapid_jobs.technicians t where tech is null or t.id=tech),'[]')));
 end if;
 if p_action<>'settlement_pay' or access_role<>'admin' or tech is null then raise exception 'Acceso no autorizado' using errcode='42501'; end if;
 v_batch_id:=(p->>'id')::uuid; amount:=(p->>'amount_cents')::bigint; paid_on:=(p->>'payment_date')::date;
 if v_batch_id is null or amount is null or amount<=0 or amount>300000000000 or paid_on is null or paid_on>today_local or paid_on<period_start then raise exception 'Importe o fecha de pago no válidos' using errcode='22023'; end if;
 perform 1 from rapid_jobs.technicians where id=tech for update;
 if not found then raise exception 'Antenista no disponible' using errcode='22023'; end if;
 select * into v_batch from rapid_jobs.commission_batches where id=v_batch_id;
 if found then
  if v_batch.technician_id=tech and v_batch.period=period_start and v_batch.payment_date=paid_on and v_batch.amount_cents=amount and v_batch.voided_at is null then return jsonb_build_object('id',v_batch.id,'amount_cents',v_batch.amount_cents); end if;
  raise exception 'Identificador de pago ya utilizado' using errcode='22023';
 end if;
 perform 1 from rapid_jobs.jobs j where j.technician_id=tech order by j.id for update;
 select coalesce(sum(greatest((j.labor_cents*30+50)/100-coalesce(r.paid_cents,0),0)),0) into v_pending
 from rapid_jobs.jobs j left join rapid_jobs.commission_receipts r on r.job_id=j.id
 where j.technician_id=tech and j.state in ('terminado','cerrado') and j.completed_at<period_end and j.payment_state<>'no_procede';
 if (p->>'expected_pending')::bigint is distinct from v_pending then raise exception 'El saldo ha cambiado. Actualiza antes de registrar el pago.' using errcode='40001'; end if;
 if amount>v_pending then raise exception 'El pago supera el saldo pendiente' using errcode='22023'; end if;
 insert into rapid_jobs.commission_batches(id,technician_id,period,payment_date,amount_cents,recorded_by) values(v_batch_id,tech,period_start,paid_on,amount,auth.uid());
 remaining:=amount;
 for item in select j.id, greatest((j.labor_cents*30+50)/100-coalesce(r.paid_cents,0),0) as due,coalesce(r.paid_cents,0) as already
 from rapid_jobs.jobs j left join rapid_jobs.commission_receipts r on r.job_id=j.id
 where j.technician_id=tech and j.state in ('terminado','cerrado') and j.completed_at<period_end and j.payment_state<>'no_procede'
 order by j.completed_at,j.number loop
  exit when remaining=0; applied:=least(remaining,item.due); if applied=0 then continue; end if;
  previous:=item.already;
  insert into rapid_jobs.commission_allocations(batch_id,job_id,amount_cents) values(v_batch_id,item.id,applied);
  insert into rapid_jobs.commission_receipts(job_id,paid_cents,recorded_by,recorded_at)
  values(item.id,previous+applied,auth.uid(),now()) on conflict(job_id) do update set paid_cents=excluded.paid_cents,recorded_by=excluded.recorded_by,recorded_at=excluded.recorded_at;
  insert into rapid_jobs.history(job_id,actor,kind,previous_values,new_values) values(item.id,auth.uid(),'settlement_pay',jsonb_build_object('commission_paid_cents',previous),jsonb_build_object('commission_paid_cents',previous+applied,'batch_id',v_batch_id));
  remaining:=remaining-applied;
 end loop;
 if remaining<>0 then raise exception 'No se pudo cuadrar la liquidación' using errcode='22023'; end if;
 return jsonb_build_object('id',v_batch_id,'amount_cents',amount);
end $$;
revoke all on function rapid_jobs.settlement_api(text,jsonb) from public,anon,authenticated;
grant execute on function rapid_jobs.settlement_api(text,jsonb) to authenticated;

create or replace function rapid_jobs.commission_api(p_action text,p jsonb default '{}'::jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare v_job rapid_jobs.jobs; amount bigint; previous bigint;
begin
 if rapid_jobs.role_id() is distinct from 'admin' then
  raise exception 'Acceso no autorizado' using errcode='42501';
 end if;
 if p_action='commission_data' then
  return (with amounts as (
   select j.id, to_char(j.created_at at time zone 'Europe/Madrid','YYYY-MM') as month,
    j.technician_id, case when j.technician_id is not null and j.state in ('terminado','cerrado') and j.payment_state<>'no_procede' then (j.labor_cents*30+50)/100 else 0 end as due,
    case when j.technician_id is not null and j.state not in ('terminado','cerrado','cancelado') and j.payment_state<>'no_procede' then (j.labor_cents*30+50)/100 else 0 end as estimated,
    coalesce(r.paid_cents,0) as paid
   from rapid_jobs.jobs j left join rapid_jobs.commission_receipts r on r.job_id=j.id
  ), totals as (
   select month,technician_id,count(*) as job_count,sum(due) as due,sum(paid) as paid,
    sum(greatest(due-paid,0)) as pending,sum(estimated) as estimated,
    sum(greatest(paid-due,0)) as adjustment
   from amounts group by month,technician_id
  )
  select jsonb_build_object('months',coalesce((select jsonb_agg(to_jsonb(t) order by month desc) from totals t),'[]'),
   'receipts',coalesce((select jsonb_object_agg(r.job_id,r.paid_cents) from rapid_jobs.commission_receipts r where r.paid_cents>0),'{}')));
 end if;
 raise exception 'Registra el pago desde Liquidaciones en la versión actualizada del panel.' using errcode='22023';
end $$;
revoke all on function rapid_jobs.commission_api(text,jsonb) from public,anon,authenticated;
grant execute on function rapid_jobs.commission_api(text,jsonb) to authenticated;
create or replace function public.rapid_jobs_api(p_action text,p jsonb default '{}'::jsonb)
returns jsonb language plpgsql security invoker set search_path='' as $$
begin
 if p_action in ('settlement_data','settlement_pay','settlement_void') then return rapid_jobs.settlement_api(p_action,p); end if;
 if p_action in ('commission_data','commission_settle','commission_undo') then return rapid_jobs.commission_api(p_action,p); end if;
 return rapid_jobs.api(p_action,p);
end $$;
revoke all on function public.rapid_jobs_api(text,jsonb) from public,anon,authenticated;
grant execute on function public.rapid_jobs_api(text,jsonb) to authenticated;
