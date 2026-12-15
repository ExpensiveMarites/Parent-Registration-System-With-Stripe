-- Family features: discount codes, refunds, waitlist, notifications and
-- attendance. Safe to run more than once.

/* ------------------------------------------------------------------------ */
/* Discount codes: what the parent actually paid                            */
/* ------------------------------------------------------------------------ */

-- amount_cents stays the full price. The webhook fills these from Stripe.
alter table public.orders
  add column if not exists discount_cents integer not null default 0,
  add column if not exists amount_paid_cents integer,
  add column if not exists promotion_code text;

/* ------------------------------------------------------------------------ */
/* Refunds: one refund per cancelled registration                           */
/* ------------------------------------------------------------------------ */

alter table public.registrations
  add column if not exists refund_cents integer,
  add column if not exists stripe_refund_id text,
  add column if not exists refunded_at timestamptz;

/* ------------------------------------------------------------------------ */
/* Notifications                                                            */
/* ------------------------------------------------------------------------ */

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null,
  title text not null,
  body text,
  link text,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists notifications_user_created_idx
  on public.notifications (user_id, created_at desc);

alter table public.notifications enable row level security;

drop policy if exists "Users can view their own notifications" on public.notifications;
create policy "Users can view their own notifications"
  on public.notifications for select to authenticated
  using (user_id = auth.uid());

drop policy if exists "Users can mark their own notifications read" on public.notifications;
create policy "Users can mark their own notifications read"
  on public.notifications for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

drop policy if exists "Users can delete their own notifications" on public.notifications;
create policy "Users can delete their own notifications"
  on public.notifications for delete to authenticated
  using (user_id = auth.uid());

-- Parents may only flip read_at; rows are written by triggers and the server.
revoke insert, update on public.notifications from anon, authenticated;
grant update (read_at) on public.notifications to authenticated;

/* ------------------------------------------------------------------------ */
/* Waitlist                                                                 */
/* ------------------------------------------------------------------------ */

create table if not exists public.waitlist_entries (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.classes (id) on delete cascade,
  child_id uuid not null references public.children (id) on delete cascade,
  parent_id uuid not null references public.profiles (id) on delete cascade,
  status text not null default 'waiting'
    check (status in ('waiting', 'notified', 'enrolled', 'removed')),
  notified_at timestamptz,
  created_at timestamptz not null default now()
);

-- A child can be on a class's waitlist only once at a time.
create unique index if not exists waitlist_one_active_entry
  on public.waitlist_entries (class_id, child_id)
  where status in ('waiting', 'notified');

create index if not exists waitlist_class_created_idx
  on public.waitlist_entries (class_id, created_at);

alter table public.waitlist_entries enable row level security;

drop policy if exists "Parents can view their waitlist entries" on public.waitlist_entries;
create policy "Parents can view their waitlist entries"
  on public.waitlist_entries for select to authenticated
  using (parent_id = auth.uid() or public.is_admin());

drop policy if exists "Parents can join waitlists for their children" on public.waitlist_entries;
create policy "Parents can join waitlists for their children"
  on public.waitlist_entries for insert to authenticated
  with check (
    parent_id = auth.uid()
    and status = 'waiting'
    and exists (
      select 1 from public.children c
      where c.id = child_id and c.parent_id = auth.uid()
    )
  );

drop policy if exists "Parents can leave waitlists" on public.waitlist_entries;
create policy "Parents can leave waitlists"
  on public.waitlist_entries for delete to authenticated
  using (parent_id = auth.uid() or public.is_admin());

drop policy if exists "Admins can update waitlist entries" on public.waitlist_entries;
create policy "Admins can update waitlist entries"
  on public.waitlist_entries for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());

/* ------------------------------------------------------------------------ */
/* Attendance                                                               */
/* ------------------------------------------------------------------------ */

create table if not exists public.attendance (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.sessions (id) on delete cascade,
  registration_id uuid not null references public.registrations (id) on delete cascade,
  status text not null check (status in ('present', 'absent', 'late')),
  marked_by uuid references public.profiles (id) on delete set null,
  marked_at timestamptz not null default now(),
  unique (session_id, registration_id)
);

alter table public.attendance enable row level security;

drop policy if exists "Admins can manage attendance" on public.attendance;
create policy "Admins can manage attendance"
  on public.attendance for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "Parents can view their children's attendance" on public.attendance;
create policy "Parents can view their children's attendance"
  on public.attendance for select to authenticated
  using (
    exists (
      select 1
      from public.registrations r
      join public.children c on c.id = r.child_id
      where r.id = registration_id and c.parent_id = auth.uid()
    )
  );

/* ------------------------------------------------------------------------ */
/* Notification helpers (internal: only triggers and the server use them)   */
/* ------------------------------------------------------------------------ */

create or replace function public.notify_user(
  p_user_id uuid, p_kind text, p_title text, p_body text, p_link text
) returns void
language sql
security definer
set search_path = public
as $$
  insert into public.notifications (user_id, kind, title, body, link)
  values (p_user_id, p_kind, p_title, p_body, p_link);
$$;

-- Tell the next family on the waitlist that a spot is free.
create or replace function public.notify_next_on_waitlist(p_class_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_entry public.waitlist_entries%rowtype;
  v_available bigint;
  v_already_notified bigint;
  v_class_name text;
  v_child_name text;
begin
  select available_count into v_available
  from public.get_class_availability(p_class_id);

  -- Families told in the last 24 hours still have first claim on a spot.
  select count(*) into v_already_notified
  from public.waitlist_entries
  where class_id = p_class_id
    and status = 'notified'
    and notified_at > now() - interval '24 hours';

  if coalesce(v_available, 0) <= v_already_notified then
    return;
  end if;

  select * into v_entry
  from public.waitlist_entries
  where class_id = p_class_id and status = 'waiting'
  order by created_at
  limit 1
  for update skip locked;

  if not found then
    return;
  end if;

  update public.waitlist_entries
  set status = 'notified', notified_at = now()
  where id = v_entry.id;

  select name into v_class_name from public.classes where id = p_class_id;
  select first_name into v_child_name from public.children where id = v_entry.child_id;

  perform public.notify_user(
    v_entry.parent_id,
    'waitlist_spot',
    'A spot opened in ' || coalesce(v_class_name, 'a class'),
    coalesce(v_child_name, 'Your child') || ' is next on the waitlist. Register soon to claim the spot.',
    '/classes/' || p_class_id || '/register'
  );
end;
$$;

/* ------------------------------------------------------------------------ */
/* Triggers                                                                 */
/* ------------------------------------------------------------------------ */

-- Registration status changes: payment confirmed, spot freed.
create or replace function public.on_registration_status_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_parent_id uuid;
  v_child_name text;
  v_class_name text;
begin
  if new.status is not distinct from old.status then
    return new;
  end if;

  select c.parent_id, c.first_name into v_parent_id, v_child_name
  from public.children c where c.id = new.child_id;
  select name into v_class_name from public.classes where id = new.class_id;

  if new.status = 'confirmed' and old.status = 'pending' then
    perform public.notify_user(
      v_parent_id,
      'registration_confirmed',
      'Payment received',
      coalesce(v_child_name, 'Your child') || ' is confirmed for ' || coalesce(v_class_name, 'the class') || '.',
      '/children'
    );

    update public.waitlist_entries
    set status = 'enrolled'
    where class_id = new.class_id
      and child_id = new.child_id
      and status in ('waiting', 'notified');
  end if;

  if new.status = 'cancelled'
     and old.status in ('pending', 'confirmed', 'cancellation_requested') then
    perform public.notify_next_on_waitlist(new.class_id);
  end if;

  return new;
end;
$$;

drop trigger if exists registration_status_change on public.registrations;
create trigger registration_status_change
  after update of status on public.registrations
  for each row execute function public.on_registration_status_change();

-- Cancellation request reviewed.
create or replace function public.on_cancellation_reviewed()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_parent_id uuid;
  v_child_name text;
  v_class_name text;
begin
  if new.status is not distinct from old.status
     or new.status not in ('approved', 'rejected') then
    return new;
  end if;

  select c.parent_id, c.first_name, cl.name
  into v_parent_id, v_child_name, v_class_name
  from public.registrations r
  join public.children c on c.id = r.child_id
  join public.classes cl on cl.id = r.class_id
  where r.id = new.registration_id;

  if v_parent_id is null then
    return new;
  end if;

  if new.status = 'approved' then
    perform public.notify_user(
      v_parent_id, 'cancellation_approved', 'Cancellation approved',
      coalesce(v_child_name, 'Your child') || ' has been removed from ' || coalesce(v_class_name, 'the class') || '.',
      '/children');
  else
    perform public.notify_user(
      v_parent_id, 'cancellation_rejected', 'Cancellation not approved',
      coalesce(v_child_name, 'Your child') || ' stays registered for ' || coalesce(v_class_name, 'the class') || '.',
      '/children');
  end if;

  return new;
end;
$$;

drop trigger if exists cancellation_reviewed on public.cancellation_requests;
create trigger cancellation_reviewed
  after update of status on public.cancellation_requests
  for each row execute function public.on_cancellation_reviewed();

-- Session moved or cancelled: tell every family in the class.
create or replace function public.on_session_changed()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_class_name text;
  v_title text;
  v_body text;
begin
  if new.status is not distinct from old.status
     and new.session_date is not distinct from old.session_date
     and new.start_time is not distinct from old.start_time
     and new.end_time is not distinct from old.end_time then
    return new;
  end if;

  select name into v_class_name from public.classes where id = new.class_id;

  if new.status = 'cancelled' then
    v_title := coalesce(v_class_name, 'Class') || ' session cancelled';
    v_body := 'The session on ' || to_char(old.session_date, 'Mon DD') || ' will not take place.';
  else
    v_title := coalesce(v_class_name, 'Class') || ' session moved';
    v_body := 'The session on ' || to_char(old.session_date, 'Mon DD') || ' is now on '
      || to_char(new.session_date, 'Mon DD') || ' at ' || to_char(new.start_time, 'HH12:MI AM') || '.';
  end if;

  insert into public.notifications (user_id, kind, title, body, link)
  select distinct c.parent_id, 'session_changed', v_title, v_body, '/dashboard'
  from public.registrations r
  join public.children c on c.id = r.child_id
  where r.class_id = new.class_id
    and r.status in ('confirmed', 'cancellation_requested');

  return new;
end;
$$;

drop trigger if exists session_changed on public.sessions;
create trigger session_changed
  after update on public.sessions
  for each row execute function public.on_session_changed();

/* ------------------------------------------------------------------------ */
/* Lock the helpers down: nobody calls these directly from the browser      */
/* ------------------------------------------------------------------------ */

revoke execute on function public.notify_user(uuid, text, text, text, text) from public, anon, authenticated;
revoke execute on function public.notify_next_on_waitlist(uuid) from public, anon, authenticated;
revoke execute on function public.on_registration_status_change() from public, anon, authenticated;
revoke execute on function public.on_cancellation_reviewed() from public, anon, authenticated;
revoke execute on function public.on_session_changed() from public, anon, authenticated;
