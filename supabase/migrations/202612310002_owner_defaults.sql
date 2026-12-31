alter table public.clients alter column user_id set default auth.uid();
alter table public.articles alter column user_id set default auth.uid();
grant select, insert, update, delete on public.profiles, public.clients, public.articles to authenticated;
