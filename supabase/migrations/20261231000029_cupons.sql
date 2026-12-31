-- Cupons (B6): duração em ciclos, limite de usos sem estouro, uso por professor e restrição por plano.
-- Aditiva: não havia cupons cadastrados nem assinaturas com cupom.
alter table public.coupons
  add column if not exists max_per_user int default 1,   -- null = sem limite por professor
  add column if not exists plan_ids uuid[];              -- null = todos os planos
alter table public.coupons
  add constraint coupons_um_desconto check ((percent_off is not null) <> (amount_off_cents is not null)),
  add constraint coupons_limites check (coalesce(max_per_user, 1) > 0 and coalesce(max_redemptions, 1) > 0 and coalesce(duration_cycles, 1) > 0);

-- preço sem o cupom, congelado na contratação: é o valor que volta quando o desconto acaba
alter table public.subscriptions add column if not exists list_price_cents int;
create index if not exists subscriptions_coupon_id_idx on public.subscriptions (coupon_id) where coupon_id is not null;

-- Motivo da recusa em linguagem do professor, ou null se o cupom pode ser usado.
-- Trava a linha do cupom: checkouts simultâneos são avaliados um por vez.
-- Assinatura pendente de outra pessoa reserva a vaga até ser paga, trocada ou encerrada pela rotina diária.
create or replace function public.coupon_problem(p_coupon uuid, p_user uuid, p_plan uuid, p_method text) returns text
language plpgsql security definer set search_path = '' as $$
declare c public.coupons; n int;
begin
  select * into c from public.coupons where id = p_coupon for update;
  if c.id is null then return 'Cupom inválido.'; end if;
  if not c.is_active or c.valid_from > now() or c.valid_until < now() then return 'Este cupom não está mais disponível.'; end if;
  if c.plan_ids is not null and not (p_plan = any (c.plan_ids)) then return 'Este cupom não vale para o plano escolhido.'; end if;
  -- no cartão o valor fica fixo no Mercado Pago; desconto por tempo limitado só é garantido no Pix
  if c.duration_cycles is not null and p_method = 'card' then return 'Este cupom vale só para pagamento por Pix.'; end if;
  if c.max_per_user is not null then
    select count(*) into n from public.subscriptions where coupon_id = c.id and user_id = p_user and coupon_counted_at is not null;
    if n >= c.max_per_user then return 'Você já usou este cupom.'; end if;
  end if;
  if c.max_redemptions is not null then
    select count(*) into n from public.subscriptions where coupon_id = c.id and user_id <> p_user and status = 'pending' and coupon_counted_at is null;
    if c.redemptions + n >= c.max_redemptions then return 'Este cupom atingiu o limite de usos.'; end if;
  end if;
  return null;
end $$;
revoke execute on function public.coupon_problem(uuid, uuid, uuid, text) from public, anon, authenticated;
grant execute on function public.coupon_problem(uuid, uuid, uuid, text) to service_role;

create or replace function public.check_coupon_on_checkout() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v text;
begin
  v := public.coupon_problem(new.coupon_id, new.user_id, new.plan_id, new.billing_method);
  if v is not null then raise exception '%', v using errcode = 'PC001'; end if;
  return new;
end $$;
revoke execute on function public.check_coupon_on_checkout() from public, anon, authenticated;
drop trigger if exists t_subscriptions_coupon_check on public.subscriptions;
create trigger t_subscriptions_coupon_check before insert on public.subscriptions
  for each row when (new.coupon_id is not null and new.status = 'pending') execute function public.check_coupon_on_checkout();

-- Fim do desconto: depois de N pagamentos aplicados, a próxima cobrança volta ao preço sem cupom.
create or replace function public.end_coupon_discount() returns trigger
language plpgsql security definer set search_path = '' as $$
declare s public.subscriptions; v_cycles int; n int;
begin
  select * into s from public.subscriptions where id = new.subscription_id;
  if s.coupon_id is null or s.list_price_cents is null or s.price_cents = s.list_price_cents then return null; end if;
  select duration_cycles into v_cycles from public.coupons where id = s.coupon_id;
  if v_cycles is null then return null; end if;
  select count(*) into n from public.payments where subscription_id = s.id and applied_at is not null and refunded_at is null;
  if n < v_cycles then return null; end if;
  update public.subscriptions set price_cents = list_price_cents where id = s.id;
  insert into public.notifications (user_id, title, body, link, category)
  values (s.user_id, 'Seu desconto terminou', 'A partir da próxima cobrança, o valor da assinatura será R$ '
          || replace(to_char(s.list_price_cents / 100.0, 'FM999990.00'), '.', ',') || '.', '/app/assinatura', 'billing');
  return null;
end $$;
revoke execute on function public.end_coupon_discount() from public, anon, authenticated;
drop trigger if exists t_payments_coupon_end on public.payments;
create trigger t_payments_coupon_end after update of applied_at on public.payments
  for each row when (old.applied_at is null and new.applied_at is not null) execute function public.end_coupon_discount();
