-- Keepsake schema. Run once on a new Supabase project.
create table public.profiles (
  user_id uuid primary key references auth.users on delete cascade,
  plan text not null default 'free' check (plan in ('free','pass','plus')),
  films_left int not null default 1,
  created_at timestamptz not null default now()
);
create table public.keepsakes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  title text not null,
  kind text not null check (kind in ('Film','Slideshow','Collection')),
  vibe text not null default 'Cozy',
  date_label text not null default '',
  share_id uuid not null default gen_random_uuid() unique,
  render_status text not null default 'none' check (render_status in ('none','rendering','done','failed')),
  render_id text,
  video_url text,
  created_at timestamptz not null default now()
);
create table public.keepsake_items (
  id uuid primary key default gen_random_uuid(),
  keepsake_id uuid not null references public.keepsakes on delete cascade,
  path text not null,
  is_video boolean not null default false,
  position int not null default 0
);
create index on public.keepsakes (user_id, created_at desc);
create index on public.keepsake_items (keepsake_id, position);

alter table public.profiles enable row level security;
alter table public.keepsakes enable row level security;
alter table public.keepsake_items enable row level security;

create policy "own profile read" on public.profiles for select using (user_id = auth.uid());
create policy "own keepsakes" on public.keepsakes for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own items" on public.keepsake_items for all
  using (exists (select 1 from public.keepsakes k where k.id = keepsake_id and k.user_id = auth.uid()))
  with check (exists (select 1 from public.keepsakes k where k.id = keepsake_id and k.user_id = auth.uid()));
-- Plan and films_left are changed only by server code (service role); users cannot write profiles.

create function public.handle_new_user() returns trigger language plpgsql security definer set search_path = '' as $$
begin insert into public.profiles (user_id) values (new.id) on conflict do nothing; return new; end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

-- Family links: anyone with the unguessable share_id can read ONE keepsake.
create function public.get_shared(p_share_id uuid) returns json language sql stable security definer set search_path = '' as $$
  select json_build_object('id', k.id, 'title', k.title, 'kind', k.kind, 'vibe', k.vibe, 'date_label', k.date_label,
    'video_url', k.video_url, 'render_status', k.render_status, 'share_id', k.share_id,
    'keepsake_items', coalesce((select json_agg(json_build_object('id', i.id, 'path', i.path, 'is_video', i.is_video, 'position', i.position)) from public.keepsake_items i where i.keepsake_id = k.id), '[]'::json))
  from public.keepsakes k where k.share_id = p_share_id
$$;
grant execute on function public.get_shared(uuid) to anon, authenticated;

-- Storage: public-by-URL bucket with unguessable paths; only the owner can write or delete.
insert into storage.buckets (id, name, public, file_size_limit) values ('moments', 'moments', true, 157286400) on conflict do nothing;
create policy "owner uploads" on storage.objects for insert to authenticated
  with check (bucket_id = 'moments' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "owner deletes" on storage.objects for delete to authenticated
  using (bucket_id = 'moments' and (storage.foldername(name))[1] = auth.uid()::text);
