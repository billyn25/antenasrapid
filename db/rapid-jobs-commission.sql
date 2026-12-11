-- Admin-only commissions, separate from customer payment and legacy prices.
-- Existing jobs and prices are not rewritten.
create table rapid_jobs.commission_receipts (
 job_id uuid primary key references rapid_jobs.jobs(id) on delete restrict,
 paid_cents bigint not null check (paid_cents between 0 and 30000000),
 recorded_by uuid not null,
 recorded_at timestamptz not null default now()
);
alter table rapid_jobs.commission_receipts enable row level security;
revoke all on rapid_jobs.commission_receipts from public,anon,authenticated;

create function rapid_jobs.commission_api(p_action text,p jsonb default '{}'::jsonb)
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
 if p_action not in ('commission_settle','commission_undo') then raise exception 'Operación no válida' using errcode='22023'; end if;
 select * into v_job from rapid_jobs.jobs where id=(p->>'id')::uuid for update;
 if not found then raise exception 'Aviso no disponible' using errcode='22023'; end if;
 if (p->>'revision')::int is distinct from v_job.revision then raise exception 'El aviso cambió. Actualiza antes de guardar.' using errcode='40001'; end if;
 previous:=coalesce((select paid_cents from rapid_jobs.commission_receipts where job_id=v_job.id),0);
 if (p->>'previous_paid')::bigint is distinct from previous then raise exception 'La liquidación cambió. Actualiza antes de guardar.' using errcode='40001'; end if;
 if p_action='commission_settle' then
  if v_job.technician_id is null or v_job.state not in ('terminado','cerrado') or v_job.payment_state='no_procede' then raise exception 'Solo se liquidan avisos terminados o cerrados con comisión' using errcode='22023'; end if;
  amount:=(v_job.labor_cents*30+50)/100;
  if amount<=previous then raise exception 'No hay comisión pendiente' using errcode='22023'; end if;
 else
  if previous=0 then raise exception 'No hay liquidación registrada' using errcode='22023'; end if;
  amount:=0;
 end if;
 insert into rapid_jobs.commission_receipts(job_id,paid_cents,recorded_by,recorded_at)
 values(v_job.id,amount,auth.uid(),now()) on conflict(job_id) do update set paid_cents=excluded.paid_cents,recorded_by=excluded.recorded_by,recorded_at=excluded.recorded_at;
 insert into rapid_jobs.history(job_id,actor,kind,new_state,previous_values,new_values)
 values(v_job.id,auth.uid(),p_action,null,jsonb_build_object('commission_paid_cents',previous),jsonb_build_object('commission_paid_cents',amount));
 return jsonb_build_object('paid_cents',amount);
end $$;
revoke all on function rapid_jobs.commission_api(text,jsonb) from public,anon,authenticated;
grant execute on function rapid_jobs.commission_api(text,jsonb) to authenticated;
-- Existing public entry point retains invoker mode and grants. All existing actions retain their original implementation.
create or replace function public.rapid_jobs_api(p_action text,p jsonb default '{}'::jsonb)
returns jsonb language plpgsql security invoker set search_path='' as $$
begin
 if p_action in ('commission_data','commission_settle','commission_undo') then
  return rapid_jobs.commission_api(p_action,p);
 end if;
 return rapid_jobs.api(p_action,p);
end $$;
revoke all on function public.rapid_jobs_api(text,jsonb) from public,anon,authenticated;
grant execute on function public.rapid_jobs_api(text,jsonb) to authenticated;
