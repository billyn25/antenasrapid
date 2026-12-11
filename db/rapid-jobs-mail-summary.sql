-- Add only non-contact operational details to the assignment mail queue.
alter table rapid_jobs.notification_queue add column mail_summary jsonb;
CREATE OR REPLACE FUNCTION rapid_jobs.mail_service(p_action text, p jsonb DEFAULT '{}'::jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
  select * into j from rapid_jobs.jobs where id=q.job_id;
  -- Snapshot only operational details on the first attempt, keeping retries idempotent.
  -- Pre-existing attempted notifications keep a null summary and the original email body.
  update rapid_jobs.notification_queue set status='sending',attempts=attempts+1,lease_until=now()+interval '2 minutes',lease_token=gen_random_uuid(),
   mail_summary=case when attempts=0 then jsonb_build_object('locality',j.locality,'service',j.service,'priority',j.priority,'appointment',j.appointment) else mail_summary end
   where id=q.id returning * into q;
  select * into t from rapid_jobs.technicians where id=q.technician_id;
  return jsonb_build_object('id',q.id,'lease_token',q.lease_token,'email',t.email,'number',j.number,'summary',q.mail_summary);
 elsif p_action='result' then
  update rapid_jobs.notification_queue set status=case when (p->>'sent')::boolean then 'sent' else 'failed' end,
   sent_at=case when (p->>'sent')::boolean then now() else null end,lease_until=null,lease_token=null
   where id=(p->>'id')::uuid and lease_token=(p->>'lease_token')::uuid and status='sending';
  return jsonb_build_object('ok',found);
 end if;
 raise exception 'Operación no autorizada' using errcode='42501';
end $function$
;
