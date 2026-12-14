-- Staff notifications, forced password change columns, and sign-in audit.
-- The whole test is rollback-only and never persists fixture changes.
\echo 1..1
begin;

create temporary table bytequest_staff_notice_context as
select
  (select user_id from public.profiles where role = 'admin' and status = 'active' limit 1) admin_id,
  (select user_id from public.profiles where role = 'admin' and status = 'active' offset 1 limit 1) second_admin_id,
  (select user_id from public.profiles where role = 'learner' and status = 'active' limit 1) learner_id;
grant select on bytequest_staff_notice_context to authenticated;

do $$
declare c record;
begin
  select * into c from bytequest_staff_notice_context;
  if c.admin_id is null or c.learner_id is null then
    raise exception 'STAFF_NOTICE_FIXTURE_PREREQUISITES_MISSING';
  end if;

  -- Forced-change columns exist with safe defaults.
  if exists (select 1 from public.profiles where must_change_password is null) then
    raise exception 'MUST_CHANGE_PASSWORD_DEFAULT_MISSING';
  end if;

  -- Account events notify every other active admin, never the actor.
  insert into public.audit_events(actor_id, actor_role, action, target_type, target_id)
  values (c.admin_id, 'admin', 'account.created', 'profile', c.learner_id);
  if exists (select 1 from public.notifications where user_id = c.admin_id and metadata->>'event_type' = 'account.created'
             and metadata->>'target_id' = c.learner_id::text and created_at >= now()) then
    raise exception 'ACTOR_NOTIFIED_OF_OWN_ACCOUNT_EVENT';
  end if;
  if c.second_admin_id is not null and not exists (
    select 1 from public.notifications where user_id = c.second_admin_id
      and metadata->>'event_type' = 'account.created' and metadata->>'target_id' = c.learner_id::text) then
    raise exception 'ADMIN_ACCOUNT_NOTIFICATION_MISSING';
  end if;

  -- A password change produces a security notice for that user.
  insert into public.audit_events(actor_id, actor_role, action, target_type, target_id)
  values (c.learner_id, 'learner', 'auth.password_changed', 'profile', c.learner_id);
  if not exists (select 1 from public.notifications where user_id = c.learner_id
                 and metadata->>'event_type' = 'auth.password_changed') then
    raise exception 'PASSWORD_CHANGED_NOTICE_MISSING';
  end if;

  -- Sign-in rows are plain audit rows and create no notification.
  insert into public.audit_events(actor_id, actor_role, action, target_type, target_id)
  values (c.learner_id, 'learner', 'auth.login', 'session', c.learner_id);
  if exists (select 1 from public.notifications where metadata->>'event_type' = 'auth.login') then
    raise exception 'LOGIN_MUST_NOT_NOTIFY';
  end if;
end
$$;

-- Authenticated users can flip read state on their own notifications but cannot clear their forced-change flag.
select set_config('request.jwt.claim.sub', (select learner_id::text from bytequest_staff_notice_context), true);
select set_config('request.jwt.claim.role', 'authenticated', true);
set local role authenticated;

update public.notifications set is_read = true
where user_id = (select learner_id from bytequest_staff_notice_context);
update public.notifications set is_read = false
where user_id = (select learner_id from bytequest_staff_notice_context);

do $$
begin
  begin
    update public.profiles set must_change_password = false
    where user_id = (select learner_id from bytequest_staff_notice_context);
    raise exception 'FORCED_CHANGE_FLAG_WRITABLE_BY_USER';
  exception when insufficient_privilege then null;
  end;

  delete from public.notifications
  where user_id = (select learner_id from bytequest_staff_notice_context)
    and metadata->>'event_type' = 'auth.password_changed';
  if exists (select 1 from public.notifications
             where user_id = (select learner_id from bytequest_staff_notice_context)
               and metadata->>'event_type' = 'auth.password_changed') then
    raise exception 'OWN_NOTIFICATION_DELETE_FAILED';
  end if;
end
$$;

reset role;
\echo ok 1 - staff notifications and account security
rollback;
