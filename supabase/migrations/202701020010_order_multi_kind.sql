alter table public.seller_orders drop constraint if exists seller_orders_kind_check;
alter table public.seller_orders add constraint seller_orders_kind_check check (kind ~ '^(commerciale|devis|bl)(,(commerciale|devis|bl))*$');
