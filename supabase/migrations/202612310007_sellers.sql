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
    execute format('create policy active_only on public.%I as restrictive for all to authenticated using (public.is_admin() or public.is_seller())', t);
  end loop;
  foreach t in array array['expenses','suppliers','treasury_accounts','treasury_transactions','account_transfers','notification_settings'] loop
    execute format('create policy admin_only on public.%I as restrictive for all to authenticated using (public.is_admin()) with check (public.is_admin())', t);
  end loop;
end $$;
create policy self_read on public.sellers for select to authenticated using (user_id = auth.uid());
create policy self_read on public.seller_permissions for select to authenticated using (seller_id = auth.uid());
create policy self_read on public.seller_notifications for select to authenticated using (seller_id = auth.uid() and public.is_seller());
create policy self_mark on public.seller_notifications for update to authenticated using (seller_id = auth.uid()) with check (seller_id = auth.uid());
revoke update on public.seller_notifications from authenticated; grant update (read_at) on public.seller_notifications to authenticated;
create policy seller_read on public.company_settings for select to authenticated using (public.is_seller());
create policy assigned_read on public.clients for select to authenticated using (seller_id = auth.uid());
create policy seller_read on public.articles for select to authenticated using (public.is_seller());
create policy w_ins on public.articles as restrictive for insert to authenticated with check (public.is_admin());
create policy w_upd on public.articles as restrictive for update to authenticated using (public.is_admin());
create policy w_del on public.articles as restrictive for delete to authenticated using (public.is_admin());
create policy w_ins on public.clients as restrictive for insert to authenticated with check (public.can('client_write'));
create policy w_upd on public.clients as restrictive for update to authenticated using (public.can('client_write'));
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
create trigger doc_guard after insert or update on public.documents for each row execute function public.doc_guard();
create policy w_del on public.documents as restrictive for delete to authenticated using (public.is_admin());

create or replace function public.seller_notify() returns trigger language plpgsql security definer set search_path = public as $$ begin
  insert into seller_notifications(seller_id, message) values (coalesce(to_jsonb(new)->>'seller_id', to_jsonb(new)->>'user_id')::uuid,
    case when tg_table_name = 'sellers' then 'Statut de votre compte : ' || (to_jsonb(new)->>'status') else 'Vos autorisations ont été modifiées.' end);
  return null; end $$;
create trigger notify_perms after insert or update on public.seller_permissions for each row execute function public.seller_notify();
create trigger notify_status after update of status on public.sellers for each row execute function public.seller_notify();
