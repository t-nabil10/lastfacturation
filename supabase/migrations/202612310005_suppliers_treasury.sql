do $$ declare t text; begin
  foreach t in array array['suppliers','treasury_accounts','treasury_transactions','account_transfers'] loop
    execute format('create table if not exists public.%I (id uuid primary key, user_id uuid not null default auth.uid() references auth.users(id), data jsonb not null, created_at timestamptz not null default now())', t);
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists owner on public.%I', t);
    execute format('create policy owner on public.%I for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid())', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;
alter table public.suppliers drop constraint if exists suppliers_ice;
alter table public.suppliers add constraint suppliers_ice check (coalesce(data->>'ice','') = '' or data->>'ice' ~ '^[0-9]{15}$');
