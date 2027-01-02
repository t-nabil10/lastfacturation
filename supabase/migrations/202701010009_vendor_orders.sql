create table if not exists public.seller_articles_map (seller_id uuid not null references public.sellers(user_id), article_id text not null, primary key (seller_id, article_id));
create table if not exists public.seller_orders (
  id uuid primary key default gen_random_uuid(), seller_id uuid not null default auth.uid() references public.sellers(user_id),
  kind text not null check (kind in ('devis','commerciale','bl')), client_id text not null, client_name text not null,
  lines jsonb not null, note text default '', status text not null default 'en attente' check (status in ('en attente','validée','refusée')),
  document_number text, created_at timestamptz not null default now());
alter table public.seller_articles_map enable row level security;
alter table public.seller_orders enable row level security;
grant select, insert, update, delete on public.seller_articles_map, public.seller_orders to authenticated;
create policy admin_all on public.seller_articles_map for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy self_read on public.seller_articles_map for select to authenticated using (seller_id = auth.uid());
create policy admin_all on public.seller_orders for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy self_read on public.seller_orders for select to authenticated using (seller_id = auth.uid() and public.is_seller());
create policy self_ask on public.seller_orders for insert to authenticated with check (
  seller_id = auth.uid() and public.is_seller() and status = 'en attente' and document_number is null
  and exists(select 1 from public.clients c where c.id::text = client_id and c.seller_id = auth.uid())
  and jsonb_array_length(lines) > 0
  and not exists(select 1 from jsonb_array_elements(lines) l where coalesce((l->>'qty')::numeric, 0) <= 0
    or not exists(select 1 from public.seller_articles_map m where m.seller_id = auth.uid() and m.article_id = l->>'article_id')));

-- Le vendeur ne voit que les articles attribués (sans prix d'achat).
create or replace function public.seller_articles() returns setof jsonb language sql stable security definer set search_path = public as $$
  select to_jsonb(a) - 'purchase_price' - 'user_id' from articles a
  join seller_articles_map m on m.article_id = a.id::text where m.seller_id = auth.uid() and public.is_seller() $$;

-- Le vendeur n'écrit plus ni documents ni clients ; il lit seulement les documents envoyés.
create policy admin_insert on public.documents as restrictive for insert to authenticated with check (public.is_admin());
create policy admin_update on public.documents as restrictive for update to authenticated using (public.is_admin());
create policy sent_only on public.documents as restrictive for select to authenticated using (public.is_admin() or (seller_id = auth.uid() and data->>'sent' = 'true'));
drop policy if exists seller_sent on public.documents;
create policy seller_sent on public.documents for select to authenticated using (seller_id = auth.uid() and data->>'sent' = 'true');
create policy admin_client_ins on public.clients as restrictive for insert to authenticated with check (public.is_admin());
create policy admin_client_upd on public.clients as restrictive for update to authenticated using (public.is_admin());
