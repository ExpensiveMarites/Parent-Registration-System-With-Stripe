-- Let a child register again for a session after cancelling, or after an
-- abandoned or failed payment.
--
-- This older index also counted cancelled registrations, so checkout wrongly
-- answered "already registered". Double bookings are still blocked by
-- registrations_one_active_per_child_class, which ignores cancelled rows.
drop index if exists public.registrations_child_class_session_unique;
