-- Cupom: o uso é contado quando a assinatura fica ativa pela primeira vez (pagamento confirmado),
-- não ao abrir o checkout. Evita que checkouts abandonados ou trocas de forma de pagamento
-- esgotem cupons limitados, e o incremento passa a ser atômico.
alter table public.subscriptions add column if not exists coupon_counted_at timestamptz;

-- assinaturas antigas com cupom já foram contadas na criação
update public.subscriptions set coupon_counted_at = created_at where coupon_id is not null and coupon_counted_at is null;

create or replace function public.count_coupon_redemption() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.coupon_id is not null and new.coupon_counted_at is null and new.status = 'active'
     and (tg_op = 'INSERT' or old.status is distinct from 'active') then
    update public.coupons set redemptions = redemptions + 1 where id = new.coupon_id;
    new.coupon_counted_at := now();
  end if;
  return new;
end $$;
revoke execute on function public.count_coupon_redemption() from public, anon, authenticated;

drop trigger if exists t_subscriptions_coupon on public.subscriptions;
create trigger t_subscriptions_coupon before insert or update of status on public.subscriptions
  for each row execute function public.count_coupon_redemption();
