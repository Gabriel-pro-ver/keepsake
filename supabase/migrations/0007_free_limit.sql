-- Free accounts can keep only one keepsake. Enforced here so it cannot be bypassed from the browser.
create or replace function public.enforce_free_limit() returns trigger language plpgsql security definer set search_path = '' as $$
declare p text; n int;
begin
  select plan into p from public.profiles where user_id = new.user_id;
  if coalesce(p, 'free') = 'free' then
    select count(*) into n from public.keepsakes where user_id = new.user_id;
    if n >= 1 then raise exception 'free_limit' using hint = 'Free accounts keep one keepsake. Get a pass to keep more.'; end if;
  end if;
  return new;
end $$;
revoke execute on function public.enforce_free_limit() from public, anon, authenticated;
drop trigger if exists keepsakes_free_limit on public.keepsakes;
create trigger keepsakes_free_limit before insert on public.keepsakes for each row execute function public.enforce_free_limit();
