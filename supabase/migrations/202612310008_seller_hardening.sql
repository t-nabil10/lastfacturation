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
create trigger doc_totals after insert or update on public.documents for each row execute function public.doc_totals();
