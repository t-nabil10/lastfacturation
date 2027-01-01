-- ===== 202612310001_phase2_clients_articles.sql =====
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
drop trigger if exists clients_set_updated_at on public.clients;
create trigger clients_set_updated_at before update on public.clients for each row execute function public.set_updated_at();
drop trigger if exists articles_set_updated_at on public.articles;
drop trigger if exists articles_set_updated_at on public.articles;
create trigger articles_set_updated_at before update on public.articles for each row execute function public.set_updated_at();
drop trigger if exists profiles_set_updated_at on public.profiles;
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
drop trigger if exists on_auth_user_created_profile on auth.users;
create trigger on_auth_user_created_profile after insert on auth.users for each row execute procedure public.handle_new_user();

-- ===== 202612310002_owner_defaults.sql =====
alter table public.clients alter column user_id set default auth.uid();
alter table public.articles alter column user_id set default auth.uid();
grant select, insert, update, delete on public.profiles, public.clients, public.articles to authenticated;

-- ===== 202612310003_documents.sql =====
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
drop policy if exists documents_owner on public.documents;
create policy documents_owner on public.documents for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
grant select, insert, update, delete on public.documents to authenticated;

-- ===== 202612310004_ice_expenses.sql =====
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
drop trigger if exists clients_ice on public.clients;
create trigger clients_ice after insert or update on public.clients for each row execute function public.check_ice();
drop trigger if exists documents_ice on public.documents;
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
drop policy if exists expenses_owner on public.expenses;
create policy expenses_owner on public.expenses for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
grant select, insert, update, delete on public.expenses to authenticated;

-- ===== 202612310005_suppliers_treasury.sql =====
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

-- ===== 202612310006_notification_settings.sql =====
create table if not exists public.notification_settings (id uuid primary key, user_id uuid not null default auth.uid() references auth.users(id), data jsonb not null, created_at timestamptz not null default now());
alter table public.notification_settings enable row level security;
drop policy if exists owner on public.notification_settings;
drop policy if exists owner on public.notification_settings;
create policy owner on public.notification_settings for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
grant select, insert, update, delete on public.notification_settings to authenticated;

-- ===== 202612310007_sellers.sql =====
-- Après exécution : insert into public.app_admin(user_id) select id from auth.users where email = 'VOTRE_EMAIL';
create table if not exists public.app_admin (user_id uuid primary key references auth.users(id));
alter table public.app_admin enable row level security;
create sequence if not exists public.seller_code_seq;
create table if not exists public.sellers (
  user_id uuid primary key references auth.users(id),
  code text not null unique default 'VD-' || lpad(nextval('public.seller_code_seq')::text, 4, '0'),
  full_name text not null, email text not null, phone text default '', address text default '', city text default '',
  status text not null default 'actif' check (status in ('actif','suspendu','désactivé')),
  created_at timestamptz not null default now());
create table if not exists public.seller_permissions (seller_id uuid primary key references public.sellers(user_id), perms jsonb not null default '{}');
create table if not exists public.seller_notifications (id bigint generated always as identity primary key, seller_id uuid not null references public.sellers(user_id), message text not null, read_at timestamptz, created_at timestamptz not null default now());
create table if not exists public.seller_activity_logs (id bigint generated always as identity primary key, seller_id uuid not null references public.sellers(user_id), action text not null, created_at timestamptz not null default now());
create table if not exists public.company_settings (id int primary key default 1 check (id = 1), data jsonb not null);
create table if not exists public.document_sequences (prefix text primary key, last int not null);
alter table public.clients add column if not exists seller_id uuid references public.sellers(user_id);
alter table public.documents add column if not exists seller_id uuid references public.sellers(user_id), add column if not exists created_by uuid default auth.uid();
create index if not exists clients_seller_idx on public.clients(seller_id);
create index if not exists documents_seller_idx on public.documents(seller_id);

create or replace function public.is_admin() returns boolean language sql stable security definer set search_path = public as $$ select exists(select 1 from app_admin where user_id = auth.uid()) $$;
create or replace function public.is_seller() returns boolean language sql stable security definer set search_path = public as $$ select exists(select 1 from sellers where user_id = auth.uid() and status = 'actif') $$;
create or replace function public.can(p text) returns boolean language sql stable security definer set search_path = public as $$ select public.is_admin() or (public.is_seller() and coalesce((select perms->>p = 'true' from seller_permissions where seller_id = auth.uid()), false)) $$;

do $$ declare t text; begin
  foreach t in array array['sellers','seller_permissions','seller_notifications','seller_activity_logs','company_settings','document_sequences'] loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
  foreach t in array array['sellers','seller_permissions','seller_notifications','seller_activity_logs','company_settings','clients','articles','documents','expenses'] loop
    execute format('drop policy if exists admin_all on public.%I', t);
    execute format('create policy admin_all on public.%I for all to authenticated using (public.is_admin()) with check (public.is_admin())', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
  -- Tout compte non autorisé (ou désactivé) est bloqué.
  foreach t in array array['clients','articles','documents','profiles'] loop
    execute format('drop policy if exists active_only on public.%I', t);
    execute format('create policy active_only on public.%I as restrictive for all to authenticated using (public.is_admin() or public.is_seller())', t);
  end loop;
  foreach t in array array['expenses','suppliers','treasury_accounts','treasury_transactions','account_transfers','notification_settings'] loop
    execute format('drop policy if exists admin_only on public.%I', t);
    execute format('create policy admin_only on public.%I as restrictive for all to authenticated using (public.is_admin()) with check (public.is_admin())', t);
  end loop;
end $$;
drop policy if exists self_read on public.sellers;
create policy self_read on public.sellers for select to authenticated using (user_id = auth.uid());
drop policy if exists self_read on public.seller_permissions;
create policy self_read on public.seller_permissions for select to authenticated using (seller_id = auth.uid());
drop policy if exists self_read on public.seller_notifications;
create policy self_read on public.seller_notifications for select to authenticated using (seller_id = auth.uid() and public.is_seller());
drop policy if exists self_mark on public.seller_notifications;
create policy self_mark on public.seller_notifications for update to authenticated using (seller_id = auth.uid()) with check (seller_id = auth.uid());
revoke update on public.seller_notifications from authenticated; grant update (read_at) on public.seller_notifications to authenticated;
drop policy if exists seller_read on public.company_settings;
create policy seller_read on public.company_settings for select to authenticated using (public.is_seller());
drop policy if exists assigned_read on public.clients;
create policy assigned_read on public.clients for select to authenticated using (seller_id = auth.uid());
drop policy if exists seller_read on public.articles;
create policy seller_read on public.articles for select to authenticated using (public.is_seller());
drop policy if exists w_ins on public.articles;
create policy w_ins on public.articles as restrictive for insert to authenticated with check (public.is_admin());
drop policy if exists w_upd on public.articles;
create policy w_upd on public.articles as restrictive for update to authenticated using (public.is_admin());
drop policy if exists w_del on public.articles;
create policy w_del on public.articles as restrictive for delete to authenticated using (public.is_admin());
drop policy if exists w_ins on public.clients;
create policy w_ins on public.clients as restrictive for insert to authenticated with check (public.can('client_write'));
drop policy if exists w_upd on public.clients;
create policy w_upd on public.clients as restrictive for update to authenticated using (public.can('client_write'));
drop policy if exists w_del on public.clients;
create policy w_del on public.clients as restrictive for delete to authenticated using (public.is_admin());

create unique index if not exists documents_number_global on public.documents(number);
-- Numérotation attribuée par le serveur (unique entre tous les vendeurs).
create or replace function public.doc_number() returns trigger language plpgsql security definer set search_path = public as $$
declare pre text; n int; begin
  if exists(select 1 from documents where id = new.id) then return new; end if;
  pre := regexp_replace(new.number, '\d+$', '');
  -- Un numéro libre fourni par l'administrateur (reprise d'anciens documents) est conservé.
  if is_admin() and not exists(select 1 from documents where number = new.number) then return new; end if;
  select coalesce(max(substring(number from '\d+$')::int), 0) into n from documents where number like pre || '%';
  insert into document_sequences values (pre, n + 1) on conflict (prefix) do update set last = greatest(document_sequences.last, n) + 1 returning last into n;
  new.number := pre || lpad(n::text, 4, '0'); new.data := jsonb_set(new.data, '{number}', to_jsonb(new.number));
  if not is_admin() then new.seller_id := auth.uid(); new.created_by := auth.uid(); new.user_id := auth.uid(); end if;
  return new;
end $$;
drop trigger if exists doc_number on public.documents;
create trigger doc_number before insert on public.documents for each row execute function public.doc_number();

create or replace function public.doc_guard() returns trigger language plpgsql security definer set search_path = public as $$
declare k text := case new.kind when 'commerciale' then 'invoice' when 'devis' then 'quote' when 'bl' then 'bl' else 'credit' end; l jsonb; begin
  if is_admin() then return null; end if;
  if tg_op = 'INSERT' then
    if not can(k || '_create') then raise exception 'Permission refusée'; end if;
    -- Une copie fidèle d'un devis du vendeur conserve ses prix.
    if not exists(select 1 from documents s where s.id::text = new.data->>'sourceId' and s.seller_id = auth.uid() and s.data->'lines' = new.data->'lines' and s.data->'remise' = new.data->'remise') then
      if coalesce((new.data->>'remise')::numeric, 0) > 0 and not can('discount') then raise exception 'Remise non autorisée'; end if;
      if not can('price_edit') then
        for l in select * from jsonb_array_elements(new.data->'lines') loop
          if not exists(select 1 from articles a where a.designation = l->>'designation' and a.selling_price_ht = (l->>'prixHT')::numeric
             and (a.vat_rate = (l->>'tva')::numeric or coalesce((new.data->>'exonere')::boolean, false))) then raise exception 'Prix ou TVA hors catalogue non autorisé'; end if;
        end loop;
      end if;
    elsif new.kind = 'commerciale' and not can('quote_convert') then raise exception 'Conversion non autorisée';
    end if;
    insert into seller_activity_logs(seller_id, action) values (auth.uid(), 'Création ' || new.number);
  else
    if new.seller_id is distinct from old.seller_id or new.kind <> old.kind or new.number <> old.number then raise exception 'Modification interdite'; end if;
    if new.data->'payments' is distinct from old.data->'payments' then
      if not can('payment_record') or not coalesce(new.data->'payments', '[]') @> coalesce(old.data->'payments', '[]') then raise exception 'Paiement non autorisé'; end if;
    end if;
    if (new.data - 'payments') is distinct from (old.data - 'payments') then
      if new.kind = 'commerciale' then raise exception 'Seul l''administrateur modifie une facture';
      elsif new.data->>'status' = 'Converti' and can('quote_convert') and (new.data - 'status') = (old.data - 'status') then null;
      elsif (new.data - 'status') = (old.data - 'status') and can(k || '_create') then null;
      else raise exception 'Modification non autorisée'; end if;
    end if;
  end if;
  return null;
end $$;
drop trigger if exists doc_guard on public.documents;
create trigger doc_guard after insert or update on public.documents for each row execute function public.doc_guard();
drop policy if exists w_del on public.documents;
create policy w_del on public.documents as restrictive for delete to authenticated using (public.is_admin());

create or replace function public.seller_notify() returns trigger language plpgsql security definer set search_path = public as $$ begin
  insert into seller_notifications(seller_id, message) values (coalesce(to_jsonb(new)->>'seller_id', to_jsonb(new)->>'user_id')::uuid,
    case when tg_table_name = 'sellers' then 'Statut de votre compte : ' || (to_jsonb(new)->>'status') else 'Vos autorisations ont été modifiées.' end);
  return null; end $$;
drop trigger if exists notify_perms on public.seller_permissions;
create trigger notify_perms after insert or update on public.seller_permissions for each row execute function public.seller_notify();
drop trigger if exists notify_status on public.sellers;
create trigger notify_status after update of status on public.sellers for each row execute function public.seller_notify();

-- ===== 202612310008_seller_hardening.sql =====
-- Le vendeur ne lit plus la table articles (prix d'achat) : catalogue sans prix d'achat.
drop policy if exists seller_read on public.articles;
create or replace function public.seller_articles() returns setof jsonb language sql stable security definer set search_path = public as $$
  select to_jsonb(a) - 'purchase_price' - 'user_id' from articles a where public.is_seller() $$;

-- Le serveur recalcule les totaux des documents des vendeurs et contrôle avoirs et paiements.
create or replace function public.doc_totals() returns trigger language plpgsql security definer set search_path = public as $$
declare d jsonb := new.data; r numeric := coalesce((new.data->>'remise')::numeric, 0); ht numeric; ttc numeric; bad boolean; src public.documents; paid numeric; credit numeric; begin
  if is_admin() then return null; end if;
  if r < 0 or r > 100 or coalesce(jsonb_array_length(d->'lines'), 0) = 0
     or coalesce((d->>'exonere')::boolean, false) is distinct from coalesce((select (data->>'exonere')::boolean from company_settings), false) then
    raise exception 'Document invalide'; end if;
  select bool_or(coalesce(not ((l->>'quantite')::numeric > 0 and (l->>'prixHT')::numeric >= 0 and (l->>'tva')::numeric between 0 and 100
      and abs((l->>'totalHT')::numeric - round(round((l->>'prixHT')::numeric * 100) * (l->>'quantite')::numeric) / 100) <= 0.01
      and (not coalesce((d->>'exonere')::boolean, false) or (l->>'tva')::numeric = 0)), true)) into bad from jsonb_array_elements(d->'lines') l;
  select sum(base), sum(base + round(base * rate / 100, 2)) into ht, ttc from (
    select (l->>'tva')::numeric rate, round(sum((l->>'totalHT')::numeric) * (100 - r) / 100, 2) base from jsonb_array_elements(d->'lines') l group by 1) x;
  if bad or coalesce(abs((d->>'totalHT')::numeric - ht) > 0.01 or abs((d->>'totalTTC')::numeric - ttc) > 0.01, true) then
    raise exception 'Totaux incohérents'; end if;
  if new.kind in ('commerciale','avoir') then
    if new.kind = 'avoir' then select * into src from documents where id::text = d->>'sourceId' and kind = 'commerciale' and seller_id = auth.uid() for update;
      if not found then raise exception 'Facture liée introuvable'; end if;
    else src := new; end if;
    select coalesce(sum((p->>'amount')::numeric), 0) into paid from jsonb_array_elements(coalesce(src.data->'payments', '[]')) p;
    select coalesce(sum((data->>'totalTTC')::numeric), 0) into credit from documents where kind = 'avoir' and data->>'sourceId' = src.id::text and coalesce(data->>'status','') <> 'Annulé';
    if paid + credit > (src.data->>'totalTTC')::numeric + 0.01
       or exists(select 1 from jsonb_array_elements(coalesce(src.data->'payments', '[]')) p where coalesce((p->>'amount')::numeric, 0) <= 0) then
      raise exception 'Montant supérieur au reste dû'; end if;
  end if;
  return null;
end $$;
drop trigger if exists doc_totals on public.documents;
drop trigger if exists doc_totals on public.documents;
create trigger doc_totals after insert or update on public.documents for each row execute function public.doc_totals();
