-- Payment safety guards for registrations and orders.
--
-- Run in the Supabase SQL editor (or `supabase db push`).
--
-- 1) One active registration per child per class.
--    Stops two simultaneous checkouts from registering the same child twice.
--    The checkout API turns the resulting unique_violation (23505) into a
--    friendly "already registered" message.
--
--    If this fails with "could not create unique index", you already have
--    duplicates. Find them with:
--
--      select child_id, class_id, array_agg(id), array_agg(status)
--      from registrations
--      where status <> 'cancelled'
--      group by child_id, class_id
--      having count(*) > 1;
--
--    and cancel the extra rows before running this again.
create unique index if not exists registrations_one_active_per_child_class
  on public.registrations (child_id, class_id)
  where status <> 'cancelled';

-- 2) Fast lookups used by checkout and the Stripe webhook.
create index if not exists registrations_order_id_idx
  on public.registrations (order_id);

create index if not exists orders_stripe_checkout_session_id_idx
  on public.orders (stripe_checkout_session_id);

-- 3) One-off cleanup of rows that are safe to free without asking Stripe:
--    a) registrations still 'pending' although their order already failed
--       or was cancelled (old bug: failure paths didn't cancel them);
--    b) orders that never got a Stripe payment page (no session ID).
--    Pending orders that DO have a Stripe session are left alone: the
--    payment may still be settling (bank debits take days). The checkout
--    API checks those with Stripe the next time the parent tries again.
update public.orders
set status = 'failed', updated_at = now()
where status = 'pending'
  and stripe_checkout_session_id is null
  and created_at < now() - interval '1 hour';

update public.registrations r
set status = 'cancelled'
from public.orders o
where r.order_id = o.id
  and r.status = 'pending'
  and o.status in ('failed', 'cancelled');

-- NOTE: the capacity re-check in /api/checkout only works if
-- get_class_availability() counts 'pending' registrations as taken seats.
-- If it only counts 'confirmed', change it to count both.
