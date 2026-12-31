create table if not exists public.documents (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users(id),
  kind text not null check (kind in ('commerciale','devis','bl','avoir')),
  number text not null,
  data jsonb not null,
  created_at timestamptz not null default now(),
  unique (user_id, number)
);
alter table public.documents enable row level security;
create policy documents_owner on public.documents for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
grant select, insert, update, delete on public.documents to authenticated;
