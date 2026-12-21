-- Optional closing message on the film's end card (default is Merry Christmas).
alter table public.keepsakes add column if not exists end_text text;
