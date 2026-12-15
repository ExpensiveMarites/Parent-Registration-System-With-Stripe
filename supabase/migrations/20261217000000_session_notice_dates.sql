-- Session change notices: "Jan 6" / "3:00 PM" instead of "Jan 06" / "03:00 PM".
-- Same function as in 20261216000000_family_features.sql, date formats only.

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
$$;
