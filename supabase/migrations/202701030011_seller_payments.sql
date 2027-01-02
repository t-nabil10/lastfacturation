create table if not exists public.seller_payments (
  id uuid primary key default gen_random_uuid(), seller_id uuid not null default auth.uid() references public.sellers(user_id),
  document_id uuid not null references public.documents(id), amount numeric(14,2) not null check (amount > 0),
  paid_on date not null default current_date, method text not null, reference text not null default '',
  status text not null default 'en attente' check (status in ('en attente','validé','refusé')), created_at timestamptz not null default now());
alter table public.seller_payments enable row level security;
revoke all on public.seller_payments from anon, authenticated;
grant select, insert on public.seller_payments to authenticated;
create policy read_own on public.seller_payments for select to authenticated using (public.is_admin() or (seller_id = auth.uid() and public.is_seller()));
create policy ask on public.seller_payments for insert to authenticated with check (
  seller_id = auth.uid() and public.is_seller() and status = 'en attente'
  and exists(select 1 from public.documents d where d.id = document_id and d.seller_id = auth.uid() and d.kind = 'commerciale' and d.data->>'sent' = 'true'));

-- Validation par l'admin uniquement : ajoute le paiement à la facture en une seule transaction.
create or replace function public.decide_seller_payment(p_id uuid, p_ok boolean) returns void language plpgsql security definer set search_path = public as $$
declare p seller_payments; d jsonb; rest numeric; begin
  if not public.is_admin() then raise exception 'Réservé à l''administrateur'; end if;
  select * into p from seller_payments where id = p_id and status = 'en attente' for update;
  if not found then raise exception 'Encaissement déjà traité'; end if;
  if p_ok then
    select data into d from documents where id = p.document_id for update;
    select (d->>'totalTTC')::numeric - coalesce(sum((x->>'amount')::numeric), 0) into rest from jsonb_array_elements(coalesce(d->'payments', '[]'::jsonb)) x;
    if p.amount > rest then raise exception 'Le montant dépasse le reste à payer'; end if;
    update documents set data = jsonb_set(d, '{payments}', coalesce(d->'payments', '[]'::jsonb) || jsonb_build_object('date', p.paid_on, 'amount', p.amount, 'method', p.method, 'reference', p.reference)) where id = p.document_id;
  end if;
  update seller_payments set status = case when p_ok then 'validé' else 'refusé' end where id = p_id;
  insert into seller_notifications (seller_id, message) values (p.seller_id, 'Encaissement de ' || p.amount || ' DH ' || case when p_ok then 'validé' else 'refusé' end || ' (' || coalesce(d->>'number', 'facture') || ').');
end $$;
revoke all on function public.decide_seller_payment(uuid, boolean) from public, anon;
grant execute on function public.decide_seller_payment(uuid, boolean) to authenticated;
