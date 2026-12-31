-- ICE : contrôle à l'insertion et lorsque la valeur change (les lignes existantes ne sont pas modifiées).
create or replace function public.check_ice() returns trigger language plpgsql as $$
declare n jsonb := to_jsonb(new); o jsonb; p text[]; v text;
begin
  if tg_op = 'UPDATE' then o := to_jsonb(old); end if;
  foreach p slice 1 in array case when tg_table_name = 'clients' then array[['ice','']] else array[['data','client'],['data','entrepreneur']] end loop
    v := case when p[1] = 'ice' then n->>'ice' else n->p[1]->p[2]->>'ice' end;
    if coalesce(v,'') <> '' and v !~ '^[0-9]{15}$'
       and v is distinct from (case when p[1] = 'ice' then o->>'ice' else o->p[1]->p[2]->>'ice' end) then
      raise exception 'L''ICE doit contenir exactement 15 chiffres.' using errcode = '23514';
    end if;
  end loop;
  return null;
end $$;
drop trigger if exists clients_ice on public.clients;
create trigger clients_ice after insert or update on public.clients for each row execute function public.check_ice();
drop trigger if exists documents_ice on public.documents;
create trigger documents_ice after insert or update on public.documents for each row execute function public.check_ice();

create table if not exists public.expenses (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users(id),
  number text not null,
  data jsonb not null check (coalesce(data->>'supplier_ice','') = '' or data->>'supplier_ice' ~ '^[0-9]{15}$'),
  created_at timestamptz not null default now(),
  unique (user_id, number)
);
alter table public.expenses enable row level security;
drop policy if exists expenses_owner on public.expenses;
create policy expenses_owner on public.expenses for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
grant select, insert, update, delete on public.expenses to authenticated;
