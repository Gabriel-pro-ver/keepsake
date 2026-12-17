create table public.payments (whop_payment_id text primary key, created_at timestamptz not null default now());
alter table public.payments enable row level security; -- no policies: only the server can touch it

-- Server-only helpers (called with the service role from edge functions).
create function public.take_film(p_user uuid) returns boolean language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  update public.profiles set films_left = films_left - 1 where user_id = p_user and plan <> 'free' and films_left > 0;
  get diagnostics n = row_count; return n > 0;
end $$;
create function public.refund_film(p_user uuid) returns void language sql security definer set search_path = '' as $$
  update public.profiles set films_left = films_left + 1 where user_id = p_user;
$$;
create function public.grant_plan(p_user uuid, p_plan text) returns void language sql security definer set search_path = '' as $$
  update public.profiles set plan = p_plan, films_left = films_left + case when p_plan = 'plus' then 20 else 5 end where user_id = p_user;
$$;
create function public.user_id_by_email(p_email text) returns uuid language sql security definer set search_path = '' as $$
  select id from auth.users where lower(email) = lower(p_email) limit 1;
$$;
revoke execute on function public.take_film, public.refund_film, public.grant_plan, public.user_id_by_email from public, anon, authenticated;
grant execute on function public.take_film, public.refund_film, public.grant_plan, public.user_id_by_email to service_role;
