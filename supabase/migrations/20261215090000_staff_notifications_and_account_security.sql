-- Capstone final-submission features:
--   1. Staff (instructor/admin) in-app notifications derived from trusted audit rows.
--   2. Temporary-password provisioning: forced password change + expiry.
--   3. Sign-in / sign-out activity in the audit trail (written by the server API).
-- No SECURITY DEFINER functions are added. Audit rows are only written by
-- existing trusted mutation boundaries or by the server (service role), so the
-- invoker trigger below runs with the same privileges that wrote the audit row.
begin;
set local lock_timeout = '5s';

-- 2. Forced password change for administrator-provisioned accounts.
alter table public.profiles
  add column must_change_password boolean not null default false,
  add column temp_password_expires_at timestamptz;
comment on column public.profiles.must_change_password is
  'Set by the server when an Admin provisions an account with a temporary password; cleared only by the server after the user sets a new password.';
comment on column public.profiles.temp_password_expires_at is
  'A temporary password stops working after this time; an Admin must issue a new one.';
-- Column grants are additive: authenticated users still cannot update these columns
-- (only full_name, avatar_url, learner_id, school, course_section, show_on_leaderboard).

-- 1. Staff notifications.
create index if not exists audit_events_created_idx on public.audit_events(created_at desc);

create function private.deliver_staff_notification() returns trigger
language plpgsql security invoker set search_path='' as $$
declare
  v_title text; v_message text; v_kind text; v_class uuid; v_class_title text;
  v_instructor uuid; v_learner_name text; v_activity_title text; v_key text;
begin
  v_key := new.action || ':' || coalesce(new.target_id::text, new.id::text);

  if new.action = 'homework.submitted' then
    select h.class_id, h.instructor_id, h.title, coalesce(nullif(p.full_name,''), p.email)
      into v_class, v_instructor, v_activity_title, v_learner_name
    from public.homework_submissions s
    join public.homework_assignments h on h.id = s.assignment_id
    left join public.profiles p on p.user_id = s.learner_id
    where s.id = new.target_id;
    v_kind := 'homework'; v_title := 'Homework submitted';
    v_message := coalesce(v_learner_name,'A learner') || ' submitted ' || coalesce(v_activity_title,'a homework activity') || '.';
  elsif new.action in ('quiz_attempt.completed','quiz_attempt.auto_submitted') then
    select c.id, c.instructor_id, q.title, coalesce(nullif(p.full_name,''), p.email)
      into v_class, v_instructor, v_activity_title, v_learner_name
    from public.quiz_attempts qa
    join public.classes c on c.id = qa.class_id
    join public.quiz_versions v on v.id = qa.quiz_version_id
    join public.quizzes q on q.id = v.quiz_id
    left join public.profiles p on p.user_id = qa.learner_id
    where qa.id = new.target_id;
    v_kind := 'quiz';
    v_title := case when new.action = 'quiz_attempt.auto_submitted' then 'Quiz auto-submitted' else 'Quiz submitted' end;
    v_message := coalesce(v_learner_name,'A learner') || case when new.action = 'quiz_attempt.auto_submitted'
      then '''s attempt on ' || coalesce(v_activity_title,'a quiz') || ' was submitted when time ran out.'
      else ' finished ' || coalesce(v_activity_title,'a quiz') || '.' end;
  elsif new.action = 'class_membership.enrolled' and new.metadata->>'source' = 'roster_claim' then
    select c.id, c.instructor_id, coalesce(nullif(p.full_name,''), p.email)
      into v_class, v_instructor, v_learner_name
    from public.classes c left join public.profiles p on p.user_id = (new.metadata->>'learner_id')::uuid
    where c.id = (new.metadata->>'class_id')::uuid;
    v_kind := 'class'; v_title := 'Learner joined your class';
    v_message := coalesce(v_learner_name,'A learner') || ' signed up and joined the class from your roster.';
  elsif new.action in ('account.created','account.deactivated','account.restored','account.role_changed','account.temp_password_issued') then
    v_kind := 'account';
    v_title := case new.action
      when 'account.created' then 'Account created'
      when 'account.deactivated' then 'Account deactivated'
      when 'account.restored' then 'Account restored'
      when 'account.role_changed' then 'Account role changed'
      else 'Temporary password issued' end;
    select coalesce(nullif(full_name,''), email) into v_learner_name from public.profiles where user_id = new.target_id;
    v_message := v_title || ': ' || coalesce(v_learner_name,'a user account') || '.';
    v_key := v_key || ':' || new.id::text;
    insert into public.notifications(user_id,title,message,type,event_key,metadata,created_at)
    select p.user_id, v_title, v_message, 'system', v_key,
      jsonb_build_object('event_type',new.action,'activity_type',v_kind,'audit_event_id',new.id,'target_id',new.target_id,'href','/logs'),
      clock_timestamp()
    from public.profiles p
    where p.role = 'admin' and p.status = 'active' and p.user_id is distinct from new.actor_id
    on conflict(user_id,event_key) where event_key is not null do nothing;
    return new;
  elsif new.action = 'auth.password_changed' and new.actor_id is not null then
    insert into public.notifications(user_id,title,message,type,event_key,metadata,created_at)
    values (new.actor_id, 'Password changed',
      'Your ByteQuest password was changed. If this was not you, contact your administrator immediately.',
      'system', v_key || ':' || new.id::text,
      jsonb_build_object('event_type',new.action,'activity_type','security','audit_event_id',new.id),
      clock_timestamp())
    on conflict(user_id,event_key) where event_key is not null do nothing;
    return new;
  else
    return new;
  end if;

  if v_instructor is null then return new; end if;
  select title into v_class_title from public.classes where id = v_class;
  insert into public.notifications(user_id,title,message,type,event_key,metadata,created_at)
  select v_instructor, v_title, v_message, 'system', v_key,
    jsonb_build_object('event_type',new.action,'activity_type',v_kind,'class_id',v_class,'class_title',v_class_title,
      'audit_event_id',new.id,'target_id',new.target_id,
      'href', case v_kind when 'homework' then '/evaluations' when 'quiz' then '/evaluations' else '/classes/' || v_class::text end),
    clock_timestamp()
  from public.profiles p
  where p.user_id = v_instructor and p.role = 'instructor' and p.status = 'active'
  on conflict(user_id,event_key) where event_key is not null do nothing;
  return new;
end $$;
revoke all on function private.deliver_staff_notification() from public,anon,authenticated,service_role;

create trigger deliver_staff_notification after insert on public.audit_events
for each row when (new.action in (
  'homework.submitted','quiz_attempt.completed','quiz_attempt.auto_submitted','class_membership.enrolled',
  'account.created','account.deactivated','account.restored','account.role_changed','account.temp_password_issued',
  'auth.password_changed'))
execute function private.deliver_staff_notification();

-- Learners and staff may delete their own notifications (clear list); read/unread already granted.
grant delete on public.notifications to authenticated;
create policy notifications_delete_own on public.notifications
  for delete to authenticated using (user_id = (select auth.uid()));

commit;
