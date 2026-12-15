-- AfterSchool Parent Portal: complete database setup.
--
-- For a NEW, empty Supabase project: paste this into the SQL editor and run it
-- once. It already includes everything in supabase/migrations, so skip those.
-- Those files are only for databases created before this one existed.

-- --------------------------------------------------------------------------
-- Types
-- --------------------------------------------------------------------------

create type public.class_status as enum ('draft', 'open', 'closed', 'cancelled');
create type public.order_status as enum ('pending', 'paid', 'failed', 'cancelled', 'refunded');
create type public.registration_status as enum ('pending', 'confirmed', 'cancellation_requested', 'cancelled');
create type public.session_status as enum ('scheduled', 'cancelled', 'rescheduled');
create type public.user_role as enum ('parent', 'admin');

-- --------------------------------------------------------------------------
-- Tables
-- --------------------------------------------------------------------------

create table public.profiles (
  id uuid not null,
  email text not null,
  full_name text not null,
  role user_role default 'parent'::user_role not null,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null,
  constraint profiles_pkey PRIMARY KEY (id)
);

create table public.schools (
  id uuid default gen_random_uuid() not null,
  name text not null,
  address text,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null,
  constraint schools_pkey PRIMARY KEY (id)
);

create table public.classes (
  id uuid default gen_random_uuid() not null,
  school_id uuid not null,
  name text not null,
  description text,
  capacity integer not null,
  price_cents integer not null,
  currency text default 'usd'::text not null,
  start_date date not null,
  end_date date not null,
  day_of_week integer not null,
  start_time time without time zone not null,
  end_time time without time zone not null,
  status class_status default 'draft'::class_status not null,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null,
  image_url text,
  constraint classes_pkey PRIMARY KEY (id),
  constraint classes_capacity_check CHECK ((capacity > 0)),
  constraint classes_date_range_check CHECK ((end_date >= start_date)),
  constraint classes_day_of_week_check CHECK (((day_of_week >= 0) AND (day_of_week <= 6))),
  constraint classes_price_cents_check CHECK ((price_cents >= 0)),
  constraint classes_time_range_check CHECK ((end_time > start_time))
);

create table public.sessions (
  id uuid default gen_random_uuid() not null,
  class_id uuid not null,
  session_date date not null,
  start_time time without time zone not null,
  end_time time without time zone not null,
  status session_status default 'scheduled'::session_status not null,
  original_session_date date,
  original_start_time time without time zone,
  original_end_time time without time zone,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null,
  original_session_start_time time without time zone,
  original_session_end_time time without time zone,
  constraint sessions_pkey PRIMARY KEY (id),
  constraint sessions_time_range_check CHECK ((end_time > start_time))
);

create table public.children (
  id uuid default gen_random_uuid() not null,
  parent_id uuid not null,
  first_name text not null,
  last_name text not null,
  date_of_birth date,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null,
  constraint children_pkey PRIMARY KEY (id)
);

create table public.orders (
  id uuid default gen_random_uuid() not null,
  parent_id uuid not null,
  amount_cents integer not null,
  currency text default 'usd'::text not null,
  status order_status default 'pending'::order_status not null,
  stripe_checkout_session_id text,
  stripe_payment_intent_id text,
  idempotency_key text not null,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null,
  discount_cents integer default 0 not null,
  amount_paid_cents integer,
  promotion_code text,
  constraint orders_pkey PRIMARY KEY (id),
  constraint orders_idempotency_key_key UNIQUE (idempotency_key),
  constraint orders_stripe_checkout_session_id_key UNIQUE (stripe_checkout_session_id),
  constraint orders_stripe_payment_intent_id_key UNIQUE (stripe_payment_intent_id),
  constraint orders_amount_cents_check CHECK ((amount_cents >= 0))
);

create table public.registrations (
  id uuid default gen_random_uuid() not null,
  child_id uuid not null,
  class_id uuid not null,
  order_id uuid not null,
  status registration_status default 'pending'::registration_status not null,
  registered_at timestamp with time zone default now() not null,
  cancelled_at timestamp with time zone,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null,
  registration_order_id uuid,
  session_id uuid,
  refund_cents integer,
  stripe_refund_id text,
  refunded_at timestamp with time zone,
  constraint registrations_pkey PRIMARY KEY (id)
);

create table public.cancellation_requests (
  id uuid default gen_random_uuid() not null,
  registration_id uuid not null,
  reason text,
  status text default 'pending'::text not null,
  requested_at timestamp with time zone default now() not null,
  reviewed_at timestamp with time zone,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null,
  constraint cancellation_requests_pkey PRIMARY KEY (id),
  constraint cancellation_requests_status_check CHECK ((status = ANY (ARRAY['pending'::text, 'approved'::text, 'rejected'::text])))
);

create table public.waitlist_entries (
  id uuid default gen_random_uuid() not null,
  class_id uuid not null,
  child_id uuid not null,
  parent_id uuid not null,
  status text default 'waiting'::text not null,
  notified_at timestamp with time zone,
  created_at timestamp with time zone default now() not null,
  constraint waitlist_entries_pkey PRIMARY KEY (id),
  constraint waitlist_entries_status_check CHECK ((status = ANY (ARRAY['waiting'::text, 'notified'::text, 'enrolled'::text, 'removed'::text])))
);

create table public.attendance (
  id uuid default gen_random_uuid() not null,
  session_id uuid not null,
  registration_id uuid not null,
  status text not null,
  marked_by uuid,
  marked_at timestamp with time zone default now() not null,
  constraint attendance_pkey PRIMARY KEY (id),
  constraint attendance_session_id_registration_id_key UNIQUE (session_id, registration_id),
  constraint attendance_status_check CHECK ((status = ANY (ARRAY['present'::text, 'absent'::text, 'late'::text])))
);

create table public.notifications (
  id uuid default gen_random_uuid() not null,
  user_id uuid not null,
  kind text not null,
  title text not null,
  body text,
  link text,
  read_at timestamp with time zone,
  created_at timestamp with time zone default now() not null,
  constraint notifications_pkey PRIMARY KEY (id)
);

create table public.stripe_events (
  id uuid default gen_random_uuid() not null,
  stripe_event_id text not null,
  event_type text not null,
  processed_at timestamp with time zone,
  created_at timestamp with time zone default now() not null,
  constraint stripe_events_pkey PRIMARY KEY (id),
  constraint stripe_events_stripe_event_id_key UNIQUE (stripe_event_id)
);

-- Relationships
alter table public.profiles
  add constraint profiles_id_fkey FOREIGN KEY (id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.classes
  add constraint classes_school_id_fkey FOREIGN KEY (school_id) REFERENCES public.schools(id) ON DELETE RESTRICT;
alter table public.sessions
  add constraint sessions_class_id_fkey FOREIGN KEY (class_id) REFERENCES public.classes(id) ON DELETE CASCADE;
alter table public.children
  add constraint children_parent_id_fkey FOREIGN KEY (parent_id) REFERENCES public.profiles(id) ON DELETE CASCADE;
alter table public.orders
  add constraint orders_parent_id_fkey FOREIGN KEY (parent_id) REFERENCES public.profiles(id) ON DELETE RESTRICT;
alter table public.registrations
  add constraint registrations_child_id_fkey FOREIGN KEY (child_id) REFERENCES public.children(id) ON DELETE RESTRICT;
alter table public.registrations
  add constraint registrations_class_id_fkey FOREIGN KEY (class_id) REFERENCES public.classes(id) ON DELETE RESTRICT;
alter table public.registrations
  add constraint registrations_order_id_fkey FOREIGN KEY (order_id) REFERENCES public.orders(id) ON DELETE RESTRICT;
alter table public.registrations
  add constraint registrations_session_id_fkey FOREIGN KEY (session_id) REFERENCES public.sessions(id) ON DELETE RESTRICT;
alter table public.cancellation_requests
  add constraint cancellation_requests_registration_id_fkey FOREIGN KEY (registration_id) REFERENCES public.registrations(id) ON DELETE CASCADE;
alter table public.waitlist_entries
  add constraint waitlist_entries_child_id_fkey FOREIGN KEY (child_id) REFERENCES public.children(id) ON DELETE CASCADE;
alter table public.waitlist_entries
  add constraint waitlist_entries_class_id_fkey FOREIGN KEY (class_id) REFERENCES public.classes(id) ON DELETE CASCADE;
alter table public.waitlist_entries
  add constraint waitlist_entries_parent_id_fkey FOREIGN KEY (parent_id) REFERENCES public.profiles(id) ON DELETE CASCADE;
alter table public.attendance
  add constraint attendance_marked_by_fkey FOREIGN KEY (marked_by) REFERENCES public.profiles(id) ON DELETE SET NULL;
alter table public.attendance
  add constraint attendance_registration_id_fkey FOREIGN KEY (registration_id) REFERENCES public.registrations(id) ON DELETE CASCADE;
alter table public.attendance
  add constraint attendance_session_id_fkey FOREIGN KEY (session_id) REFERENCES public.sessions(id) ON DELETE CASCADE;
alter table public.notifications
  add constraint notifications_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.profiles(id) ON DELETE CASCADE;

-- --------------------------------------------------------------------------
-- Indexes
-- --------------------------------------------------------------------------

CREATE UNIQUE INDEX cancellation_requests_one_pending ON public.cancellation_requests USING btree (registration_id) WHERE (status = 'pending'::text);
CREATE INDEX children_parent_id_idx ON public.children USING btree (parent_id);
CREATE INDEX classes_school_id_idx ON public.classes USING btree (school_id);
CREATE INDEX classes_status_idx ON public.classes USING btree (status);
CREATE INDEX notifications_user_created_idx ON public.notifications USING btree (user_id, created_at DESC);
CREATE INDEX orders_parent_id_idx ON public.orders USING btree (parent_id);
CREATE INDEX orders_status_idx ON public.orders USING btree (status);
CREATE INDEX orders_stripe_checkout_session_id_idx ON public.orders USING btree (stripe_checkout_session_id);
CREATE INDEX registrations_child_id_idx ON public.registrations USING btree (child_id);
CREATE INDEX registrations_class_id_idx ON public.registrations USING btree (class_id);
CREATE UNIQUE INDEX registrations_one_active_per_child_class ON public.registrations USING btree (child_id, class_id) WHERE (status <> 'cancelled'::registration_status);
CREATE INDEX registrations_order_id_idx ON public.registrations USING btree (order_id);
CREATE INDEX registrations_session_id_idx ON public.registrations USING btree (session_id);
CREATE INDEX registrations_status_idx ON public.registrations USING btree (status);
CREATE UNIQUE INDEX sessions_class_date_unique ON public.sessions USING btree (class_id, session_date);
CREATE INDEX sessions_class_id_idx ON public.sessions USING btree (class_id);
CREATE INDEX sessions_date_idx ON public.sessions USING btree (session_date);
CREATE INDEX waitlist_class_created_idx ON public.waitlist_entries USING btree (class_id, created_at);
CREATE UNIQUE INDEX waitlist_one_active_entry ON public.waitlist_entries USING btree (class_id, child_id) WHERE (status = ANY (ARRAY['waiting'::text, 'notified'::text]));

-- --------------------------------------------------------------------------
-- Functions
-- --------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.approve_cancellation_request(p_request_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
declare
  v_registration_id uuid;
  v_request_status text;
  v_registration_status registration_status;
begin
  /*
   * Verify the current user is an admin.
   */
  if not public.is_admin() then
    raise exception 'Admin access required';
  end if;

  /*
   * Lock the cancellation request.
   * This prevents two admins from processing the same request
   * concurrently.
   */
  select
    registration_id,
    status
  into
    v_registration_id,
    v_request_status
  from public.cancellation_requests
  where id = p_request_id
  for update;

  if not found then
    raise exception 'Cancellation request not found';
  end if;

  /*
   * Only pending requests can be approved.
   */
  if v_request_status <> 'pending' then
    raise exception 'Cancellation request has already been reviewed';
  end if;

  /*
   * Lock the registration.
   */
  select status
  into v_registration_status
  from public.registrations
  where id = v_registration_id
  for update;

  if not found then
    raise exception 'Registration not found';
  end if;

  /*
   * The registration must still be active.
   */
  if v_registration_status not in (
    'confirmed',
    'cancellation_requested'
  ) then
    raise exception 'Registration cannot be cancelled from its current status';
  end if;

  /*
   * Approve the cancellation request.
   */
  update public.cancellation_requests
  set
    status = 'approved',
    reviewed_at = now(),
    updated_at = now()
  where id = p_request_id;

  /*
   * Cancel the registration.
   */
  update public.registrations
  set
    status = 'cancelled',
    cancelled_at = now(),
    updated_at = now()
  where id = v_registration_id;

end;
$function$;

CREATE OR REPLACE FUNCTION public.complete_order_registration(p_order_id uuid, p_checkout_session_id text, p_payment_intent_id text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_order_status public.order_status;
begin

  /*
   * Lock and retrieve the order.
   */
  select status
  into v_order_status
  from public.orders
  where id = p_order_id
  for update;

  /*
   * The order must exist.
   */
  if v_order_status is null then
    raise exception 'Order not found: %', p_order_id;
  end if;

  /*
   * If the order is already paid, the operation
   * is safely idempotent.
   */
  if v_order_status = 'paid' then
    return;
  end if;

  /*
   * Only pending orders can be completed.
   */
  if v_order_status <> 'pending' then
    raise exception
      'Order % cannot be completed because its status is %',
      p_order_id,
      v_order_status;
  end if;

  /*
   * Mark the order as paid.
   */
  update public.orders
  set
    status = 'paid',
    stripe_checkout_session_id = p_checkout_session_id,
    stripe_payment_intent_id = p_payment_intent_id,
    updated_at = now()
  where id = p_order_id;

  /*
   * Confirm every registration belonging
   * to this order.
   */
  update public.registrations
  set
    status = 'confirmed',
    updated_at = now()
  where order_id = p_order_id
    and status = 'pending';

end;
$function$;

CREATE OR REPLACE FUNCTION public.confirm_paid_order(p_order_id uuid, p_checkout_session_id text, p_payment_intent_id text)
 RETURNS void
 LANGUAGE plpgsql
AS $function$
begin
  update public.orders
  set
    status = 'paid',
    stripe_checkout_session_id = p_checkout_session_id,
    stripe_payment_intent_id = p_payment_intent_id,
    updated_at = now()
  where id = p_order_id;

  update public.registrations
  set
    status = 'confirmed',
    registered_at = coalesce(registered_at, now()),
    updated_at = now()
  where order_id = p_order_id
    and status = 'pending';
end;
$function$;

CREATE OR REPLACE FUNCTION public.create_registration(p_parent_id uuid, p_child_id uuid, p_class_id uuid, p_order_id uuid)
 RETURNS registrations
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_registration public.registrations;
  v_capacity integer;
  v_current_count integer;
begin

  -- Make sure the child belongs to the parent.
  if not exists (
    select 1
    from public.children
    where id = p_child_id
      and parent_id = p_parent_id
  ) then
    raise exception 'Child does not belong to parent';
  end if;


  -- Lock the class row.
  --
  -- This is the important concurrency protection.
  select capacity
  into v_capacity
  from public.classes
  where id = p_class_id
    and status = 'open'
  for update;


  if v_capacity is null then
    raise exception 'Class does not exist or is not open';
  end if;


  -- Prevent the same child from registering
  -- for the same class twice.
  if exists (
    select 1
    from public.registrations
    where child_id = p_child_id
      and class_id = p_class_id
      and status in ('pending', 'confirmed')
  ) then
    raise exception 'Child is already registered for this class';
  end if;


  -- Count registrations currently consuming seats.
  select count(*)
  into v_current_count
  from public.registrations
  where class_id = p_class_id
    and status in ('pending', 'confirmed');


  -- Check capacity.
  if v_current_count >= v_capacity then
    raise exception 'Class is full';
  end if;


  -- Create the registration.
  insert into public.registrations (
    child_id,
    class_id,
    order_id,
    status
  )
  values (
    p_child_id,
    p_class_id,
    p_order_id,
    'pending'
  )
  returning *
  into v_registration;


  return v_registration;

end;
$function$;

CREATE OR REPLACE FUNCTION public.get_class_availability(p_class_id uuid)
 RETURNS TABLE(capacity integer, registered_count bigint, available_count bigint)
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select
    c.capacity,
    count(r.id) filter (
      where r.status in (
        'pending',
        'confirmed',
        'cancellation_requested'
      )
    ) as registered_count,
    greatest(
      c.capacity - count(r.id) filter (
        where r.status in (
          'pending',
          'confirmed',
          'cancellation_requested'
        )
      ),
      0
    ) as available_count
  from public.classes c
  left join public.registrations r
    on r.class_id = c.id
  where c.id = p_class_id
  group by c.id, c.capacity;
$function$;

CREATE OR REPLACE FUNCTION public.handle_new_user()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  insert into public.profiles (
    id,
    email,
    full_name,
    role
  )
  values (
    new.id,
    new.email,
    coalesce(
      new.raw_user_meta_data ->> 'full_name',
      ''
    ),
    'parent'
  );

  return new;
end;
$function$;

CREATE OR REPLACE FUNCTION public.is_admin()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid()
      and role = 'admin'
  );
$function$;

CREATE OR REPLACE FUNCTION public.notify_next_on_waitlist(p_class_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_entry public.waitlist_entries%rowtype;
  v_available bigint;
  v_already_notified bigint;
  v_class_name text;
  v_child_name text;
begin
  select available_count into v_available
  from public.get_class_availability(p_class_id);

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
$function$;

CREATE OR REPLACE FUNCTION public.notify_user(p_user_id uuid, p_kind text, p_title text, p_body text, p_link text)
 RETURNS void
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  insert into public.notifications (user_id, kind, title, body, link)
  values (p_user_id, p_kind, p_title, p_body, p_link);
$function$;

CREATE OR REPLACE FUNCTION public.on_cancellation_reviewed()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
$function$;

CREATE OR REPLACE FUNCTION public.on_registration_status_change()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
$function$;

CREATE OR REPLACE FUNCTION public.on_session_changed()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
    v_body := 'The session on ' || to_char(old.session_date, 'Mon FMDD') || ' will not take place.';
  else
    v_title := coalesce(v_class_name, 'Class') || ' session moved';
    v_body := 'The session on ' || to_char(old.session_date, 'Mon FMDD') || ' is now on '
      || to_char(new.session_date, 'Mon FMDD') || ' at ' || to_char(new.start_time, 'FMHH12:MI AM') || '.';
  end if;

  insert into public.notifications (user_id, kind, title, body, link)
  select distinct c.parent_id, 'session_changed', v_title, v_body, '/dashboard'
  from public.registrations r
  join public.children c on c.id = r.child_id
  where r.class_id = new.class_id
    and r.status in ('confirmed', 'cancellation_requested');

  return new;
end;
$function$;

CREATE OR REPLACE FUNCTION public.reject_cancellation_request(p_request_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
declare
  v_registration_id uuid;
  v_request_status text;
  v_registration_status registration_status;
begin
  /*
   * Verify the current user is an admin.
   */
  if not public.is_admin() then
    raise exception 'Admin access required';
  end if;

  /*
   * Lock the cancellation request.
   */
  select
    registration_id,
    status
  into
    v_registration_id,
    v_request_status
  from public.cancellation_requests
  where id = p_request_id
  for update;

  if not found then
    raise exception 'Cancellation request not found';
  end if;

  /*
   * Only pending requests can be rejected.
   */
  if v_request_status <> 'pending' then
    raise exception 'Cancellation request has already been reviewed';
  end if;

  /*
   * Lock the registration.
   */
  select status
  into v_registration_status
  from public.registrations
  where id = v_registration_id
  for update;

  if not found then
    raise exception 'Registration not found';
  end if;

  /*
   * The registration must still be active.
   */
  if v_registration_status not in (
    'confirmed',
    'cancellation_requested'
  ) then
    raise exception 'Registration cannot be restored from its current status';
  end if;

  /*
   * Reject the cancellation request.
   */
  update public.cancellation_requests
  set
    status = 'rejected',
    reviewed_at = now(),
    updated_at = now()
  where id = p_request_id;

  /*
   * Keep the registration confirmed.
   */
  update public.registrations
  set
    status = 'confirmed',
    updated_at = now()
  where id = v_registration_id;

end;
$function$;

-- Functions are private unless granted here.
revoke all on function public.approve_cancellation_request(uuid) from public, anon, authenticated;
grant execute on function public.approve_cancellation_request(uuid) to authenticated, service_role;
revoke all on function public.complete_order_registration(uuid, text, text) from public, anon, authenticated;
grant execute on function public.complete_order_registration(uuid, text, text) to service_role;
revoke all on function public.confirm_paid_order(uuid, text, text) from public, anon, authenticated;
grant execute on function public.confirm_paid_order(uuid, text, text) to service_role;
revoke all on function public.create_registration(uuid, uuid, uuid, uuid) from public, anon, authenticated;
grant execute on function public.create_registration(uuid, uuid, uuid, uuid) to service_role;
revoke all on function public.get_class_availability(uuid) from public, anon, authenticated;
grant execute on function public.get_class_availability(uuid) to authenticated, service_role;
revoke all on function public.handle_new_user() from public, anon, authenticated;
grant execute on function public.handle_new_user() to service_role;
revoke all on function public.is_admin() from public, anon, authenticated;
grant execute on function public.is_admin() to anon, authenticated, service_role;
revoke all on function public.notify_next_on_waitlist(uuid) from public, anon, authenticated;
grant execute on function public.notify_next_on_waitlist(uuid) to service_role;
revoke all on function public.notify_user(uuid, text, text, text, text) from public, anon, authenticated;
grant execute on function public.notify_user(uuid, text, text, text, text) to service_role;
revoke all on function public.on_cancellation_reviewed() from public, anon, authenticated;
grant execute on function public.on_cancellation_reviewed() to service_role;
revoke all on function public.on_registration_status_change() from public, anon, authenticated;
grant execute on function public.on_registration_status_change() to service_role;
revoke all on function public.on_session_changed() from public, anon, authenticated;
grant execute on function public.on_session_changed() to service_role;
revoke all on function public.reject_cancellation_request(uuid) from public, anon, authenticated;
grant execute on function public.reject_cancellation_request(uuid) to authenticated, service_role;

-- --------------------------------------------------------------------------
-- Triggers
-- --------------------------------------------------------------------------

CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();
CREATE TRIGGER cancellation_reviewed AFTER UPDATE OF status ON public.cancellation_requests FOR EACH ROW EXECUTE FUNCTION public.on_cancellation_reviewed();
CREATE TRIGGER registration_status_change AFTER UPDATE OF status ON public.registrations FOR EACH ROW EXECUTE FUNCTION public.on_registration_status_change();
CREATE TRIGGER session_changed AFTER UPDATE ON public.sessions FOR EACH ROW EXECUTE FUNCTION public.on_session_changed();

-- --------------------------------------------------------------------------
-- Access: table permissions, then Row Level Security
-- --------------------------------------------------------------------------

grant select, insert, update, delete on all tables in schema public
  to anon, authenticated, service_role;

-- Parents can change only their name, never their role.
revoke update on public.profiles from anon, authenticated;
grant update (full_name) on public.profiles to authenticated;

-- Notifications are written by the database; users can only mark them read.
revoke insert, update on public.notifications from anon, authenticated;
grant update (read_at) on public.notifications to authenticated;

alter table public.profiles enable row level security;
alter table public.schools enable row level security;
alter table public.classes enable row level security;
alter table public.sessions enable row level security;
alter table public.children enable row level security;
alter table public.orders enable row level security;
alter table public.registrations enable row level security;
alter table public.cancellation_requests enable row level security;
alter table public.waitlist_entries enable row level security;
alter table public.attendance enable row level security;
alter table public.notifications enable row level security;
alter table public.stripe_events enable row level security;

create policy "Admins can manage attendance"
  on public.attendance for all to authenticated
  using (is_admin())
  with check (is_admin());

create policy "Parents can view their children's attendance"
  on public.attendance for select to authenticated
  using ((EXISTS ( SELECT 1
   FROM (registrations r
     JOIN children c ON ((c.id = r.child_id)))
  WHERE ((r.id = attendance.registration_id) AND (c.parent_id = auth.uid())))));

create policy "Admins can update cancellation requests"
  on public.cancellation_requests for update to authenticated
  using (is_admin())
  with check (is_admin());

create policy "Admins can view all cancellation requests"
  on public.cancellation_requests for select to authenticated
  using (is_admin());

create policy "Parents can request cancellation"
  on public.cancellation_requests for insert to authenticated
  with check ((EXISTS ( SELECT 1
   FROM (registrations r
     JOIN children c ON ((c.id = r.child_id)))
  WHERE ((r.id = cancellation_requests.registration_id) AND (c.parent_id = auth.uid()) AND (r.status = 'confirmed'::registration_status)))));

create policy "Parents can view their cancellation requests"
  on public.cancellation_requests for select to authenticated
  using ((EXISTS ( SELECT 1
   FROM (registrations r
     JOIN children c ON ((c.id = r.child_id)))
  WHERE ((r.id = cancellation_requests.registration_id) AND (c.parent_id = auth.uid())))));

create policy "Admins can view all children"
  on public.children for select to authenticated
  using (is_admin());

create policy "Parents can create their own children"
  on public.children for insert to authenticated
  with check ((parent_id = auth.uid()));

create policy "Parents can update their own children"
  on public.children for update to authenticated
  using ((parent_id = auth.uid()))
  with check ((parent_id = auth.uid()));

create policy "Parents can view their own children"
  on public.children for select to authenticated
  using ((parent_id = auth.uid()));

create policy "Admins can manage classes"
  on public.classes for all to authenticated
  using (is_admin())
  with check (is_admin());

create policy "Authenticated users can view classes"
  on public.classes for select to authenticated
  using ((status = 'open'::class_status));

create policy "Users can delete their own notifications"
  on public.notifications for delete to authenticated
  using ((user_id = auth.uid()));

create policy "Users can mark their own notifications read"
  on public.notifications for update to authenticated
  using ((user_id = auth.uid()))
  with check ((user_id = auth.uid()));

create policy "Users can view their own notifications"
  on public.notifications for select to authenticated
  using ((user_id = auth.uid()));

create policy "Admins can view all orders"
  on public.orders for select to authenticated
  using (is_admin());

create policy "Parents can view their own orders"
  on public.orders for select to authenticated
  using ((parent_id = auth.uid()));

create policy "Admins can view all profiles"
  on public.profiles for select to authenticated
  using (is_admin());

create policy "Parents can update their own profile"
  on public.profiles for update to authenticated
  using ((id = auth.uid()))
  with check ((id = auth.uid()));

create policy "Parents can view their own profile"
  on public.profiles for select to authenticated
  using ((id = auth.uid()));

create policy "Admins can update registrations"
  on public.registrations for update to authenticated
  using (is_admin())
  with check (is_admin());

create policy "Admins can view all registrations"
  on public.registrations for select to authenticated
  using (is_admin());

create policy "Parents can view their own registrations"
  on public.registrations for select to authenticated
  using ((EXISTS ( SELECT 1
   FROM children c
  WHERE ((c.id = registrations.child_id) AND (c.parent_id = auth.uid())))));

create policy "Admins can manage schools"
  on public.schools for all to authenticated
  using (is_admin())
  with check (is_admin());

create policy "Authenticated users can view schools"
  on public.schools for select to authenticated
  using (true);

create policy "Admins can manage sessions"
  on public.sessions for all to authenticated
  using (is_admin())
  with check (is_admin());

create policy "Authenticated users can view sessions"
  on public.sessions for select to authenticated
  using (true);

create policy "Admins can update waitlist entries"
  on public.waitlist_entries for update to authenticated
  using (is_admin())
  with check (is_admin());

create policy "Parents can join waitlists for their children"
  on public.waitlist_entries for insert to authenticated
  with check (((parent_id = auth.uid()) AND (status = 'waiting'::text) AND (EXISTS ( SELECT 1
   FROM children c
  WHERE ((c.id = waitlist_entries.child_id) AND (c.parent_id = auth.uid()))))));

create policy "Parents can leave waitlists"
  on public.waitlist_entries for delete to authenticated
  using (((parent_id = auth.uid()) OR is_admin()));

create policy "Parents can view their waitlist entries"
  on public.waitlist_entries for select to authenticated
  using (((parent_id = auth.uid()) OR is_admin()));


-- --------------------------------------------------------------------------
-- Class photos (Storage)
-- --------------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('class-images', 'class-images', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

create policy "admins delete class images"
  on storage.objects for delete to authenticated
  using (((bucket_id = 'class-images'::text) AND is_admin()));

create policy "admins update class images"
  on storage.objects for update to authenticated
  using (((bucket_id = 'class-images'::text) AND is_admin()));

create policy "admins upload class images"
  on storage.objects for insert to authenticated
  with check (((bucket_id = 'class-images'::text) AND is_admin()));

create policy "class images are public"
  on storage.objects for select to public
  using ((bucket_id = 'class-images'::text));
