alter table public.keepsakes add column from_name text not null default '';
create or replace function public.get_shared(p_share_id uuid) returns json language sql stable security definer set search_path = '' as $$
  select json_build_object('id', k.id, 'title', k.title, 'kind', k.kind, 'vibe', k.vibe, 'date_label', k.date_label, 'from_name', k.from_name,
    'video_url', k.video_url, 'render_status', k.render_status, 'share_id', k.share_id,
    'keepsake_items', coalesce((select json_agg(json_build_object('id', i.id, 'path', i.path, 'is_video', i.is_video, 'position', i.position)) from public.keepsake_items i where i.keepsake_id = k.id), '[]'::json))
  from public.keepsakes k where k.share_id = p_share_id
$$;
