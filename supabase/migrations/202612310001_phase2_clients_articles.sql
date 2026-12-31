-- FacturationPro V2 — Phase 2: profils, clients et articles
-- À exécuter dans Supabase SQL Editor après création du projet.
create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.clients (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  client_type text not null default 'individual' check (client_type in ('individual','company')),
  name text not null check (length(trim(name)) > 0),
  company_name text,
  tax_identifier text,
  ice text,
  if_number text,
  rc_number text,
  address text,
  city text,
  country text not null default 'Maroc',
  phone text,
  email text,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.articles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  reference text,
  designation text not null check (length(trim(designation)) > 0),
  description text,
  category text,
  article_type text not null default 'product' check (article_type in ('product','service')),
  unit text not null default 'unité',
  purchase_price numeric(14,2) check (purchase_price is null or purchase_price >= 0),
  selling_price_ht numeric(14,2) check (selling_price_ht is null or selling_price_ht >= 0),
  vat_rate numeric(5,2) not null default 20 check (vat_rate in (0,7,10,14,20)),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists clients_user_name_idx on public.clients(user_id, name);
create index if not exists clients_user_ice_idx on public.clients(user_id, ice) where ice is not null and ice <> '';
create index if not exists clients_user_phone_idx on public.clients(user_id, phone);
create index if not exists articles_user_designation_idx on public.articles(user_id, designation);
create unique index if not exists articles_user_reference_unique on public.articles(user_id, lower(reference)) where reference is not null and reference <> '';

alter table public.profiles enable row level security;
alter table public.clients enable row level security;
alter table public.articles enable row level security;

drop policy if exists "profile owner access" on public.profiles;
create policy "profile owner access" on public.profiles for all to authenticated using (id = auth.uid()) with check (id = auth.uid());
drop policy if exists "clients owner access" on public.clients;
create policy "clients owner access" on public.clients for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists "articles owner access" on public.articles;
create policy "articles owner access" on public.articles for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

create or replace function public.set_updated_at()
returns trigger language plpgsql as $$ begin new.updated_at = now(); return new; end; $$;
drop trigger if exists clients_set_updated_at on public.clients;
create trigger clients_set_updated_at before update on public.clients for each row execute function public.set_updated_at();
drop trigger if exists articles_set_updated_at on public.articles;
create trigger articles_set_updated_at before update on public.articles for each row execute function public.set_updated_at();
drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at before update on public.profiles for each row execute function public.set_updated_at();

-- Créer automatiquement le profil minimal à l'inscription Auth.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data->>'display_name', ''))
  on conflict (id) do nothing;
  return new;
end;
$$;
drop trigger if exists on_auth_user_created_profile on auth.users;
create trigger on_auth_user_created_profile after insert on auth.users for each row execute procedure public.handle_new_user();
