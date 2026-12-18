-- A Plus payment (including each yearly renewal) resets the allowance to 20. A Pass adds 5.
create or replace function public.grant_plan(p_user uuid, p_plan text) returns void language sql security definer set search_path = '' as $$
  update public.profiles set
    plan = case when plan = 'plus' then 'plus' else p_plan end,
    films_left = case when p_plan = 'plus' then 20 else films_left + 5 end
  where user_id = p_user;
$$;
revoke execute on function public.grant_plan(uuid, text) from public, anon, authenticated;
grant execute on function public.grant_plan(uuid, text) to service_role;
