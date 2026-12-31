create table if not exists public.notification_settings (id uuid primary key, user_id uuid not null default auth.uid() references auth.users(id), data jsonb not null, created_at timestamptz not null default now());
alter table public.notification_settings enable row level security;
drop policy if exists owner on public.notification_settings;
create policy owner on public.notification_settings for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
grant select, insert, update, delete on public.notification_settings to authenticated;
