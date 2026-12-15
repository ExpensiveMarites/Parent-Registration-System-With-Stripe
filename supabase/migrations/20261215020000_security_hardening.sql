-- Security hardening (found in an audit of the live database).
--
-- 1) Privilege escalation: the "Parents can update their own profile"
--    policy let a parent update ANY column of their profile row, including
--    `role`. Setting role = 'admin' made is_admin() true and unlocked every
--    admin policy. Parents may now only change their display name.
revoke update on public.profiles from anon, authenticated;
grant update (full_name) on public.profiles to authenticated;

-- 2) complete_order_registration() is SECURITY DEFINER (bypasses RLS) and
--    was executable by everyone, including logged-out visitors: anyone who
--    knew an order id could mark it paid without paying. Payments are
--    confirmed by the Stripe webhook (service role) via confirm_paid_order().
revoke execute on function public.complete_order_registration(uuid, text, text)
  from public, anon, authenticated;

-- 3) create_registration() is SECURITY DEFINER and trusts the caller's
--    p_parent_id, so any visitor could register any child. The app does not
--    use it (checkout inserts rows with the service role).
revoke execute on function public.create_registration(uuid, uuid, uuid, uuid)
  from public, anon, authenticated;

-- 4) Tidy-ups (defence in depth, no behaviour change for the app):
--    - handle_new_user() is a trigger; nobody needs to call it directly.
--    - Admin review functions already check is_admin(), but logged-out
--      visitors have no reason to call them.
--    - Seat counts are only shown to signed-in parents.
revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.approve_cancellation_request(uuid) from public, anon;
revoke execute on function public.reject_cancellation_request(uuid) from public, anon;
revoke execute on function public.get_class_availability(uuid) from public, anon;

-- 5) Functions created later in the public schema should not be callable by
--    everyone by default.
alter default privileges in schema public revoke execute on functions from public, anon;
