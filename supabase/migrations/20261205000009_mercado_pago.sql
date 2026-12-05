-- Mercado Pago: cartão recorrente (preapproval) + Pix avulso por vencimento (Checkout Pro).
-- Toda liberação/renovação passa por billing_apply_payment(): atômica e idempotente.

alter table public.subscriptions
  add column if not exists billing_method text check (billing_method in ('card','pix')),
  add column if not exists checkout_url text;
alter table public.subscriptions alter column provider set default 'mercadopago';

alter table public.payments
  add column if not exists applied_at timestamptz,
  add column if not exists charge_id uuid;

-- Cobranças Pix (uma por vencimento)
create table if not exists public.charges (
  id uuid primary key default gen_random_uuid(),
  subscription_id uuid not null references public.subscriptions(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  amount_cents int not null check (amount_cents > 0),
  due_date date not null,
  status text not null default 'creating' check (status in ('creating','pending','paid','expired','canceled','failed')),
  provider_preference_id text,
  checkout_url text,
  provider_payment_id text,
  expires_at timestamptz,
  paid_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
-- no máximo UMA cobrança viva por assinatura e vencimento (cliques repetidos e cron não duplicam)
create unique index if not exists charges_one_per_cycle on public.charges (subscription_id, due_date)
  where status in ('creating','pending','paid');
create index if not exists charges_user on public.charges (user_id, due_date desc);
alter table public.payments add constraint payments_charge_fk foreign key (charge_id) references public.charges(id) on delete set null;
create trigger t_charges_upd before update on public.charges for each row execute function public.touch_updated_at();

alter table public.charges enable row level security;
create policy own_read on public.charges for select using (user_id = auth.uid() or public.is_admin());
-- escrita somente pelo servidor (service role)

-- No máximo uma assinatura "viva" por professor (evita duas assinaturas por cliques repetidos)
create unique index if not exists subscriptions_one_live on public.subscriptions (user_id)
  where status in ('pending','trialing','active','past_due');

/**
 * Aplica um pagamento confirmado pela API do Mercado Pago.
 * - Grava/atualiza o pagamento (único por provider_payment_id).
 * - Estende o período UMA única vez por pagamento aprovado (applied_at), com a assinatura travada (FOR UPDATE).
 * - Estorno/chargeback de pagamento já aplicado expira a assinatura.
 */
create or replace function public.billing_apply_payment(
  p_subscription uuid, p_provider_payment_id text, p_status text, p_amount_cents int,
  p_method text, p_paid_at timestamptz default null, p_charge uuid default null
) returns text
language plpgsql security definer set search_path = '' as $$
declare
  s public.subscriptions; pl public.plans; pay public.payments;
  v_status public.payment_status;
  v_base timestamptz; v_end timestamptz;
begin
  select * into s from public.subscriptions where id = p_subscription for update;
  if s.id is null then raise exception 'assinatura % não encontrada', p_subscription; end if;
  select * into pl from public.plans where id = s.plan_id;

  v_status := case p_status
    when 'approved' then 'received' when 'authorized' then 'confirmed'
    when 'refunded' then 'refunded' when 'charged_back' then 'refunded'
    when 'cancelled' then 'canceled' when 'rejected' then 'failed'
    else 'pending' end::public.payment_status;

  insert into public.payments (subscription_id, user_id, provider, provider_payment_id, amount_cents, billing_type, status, paid_at, due_date, charge_id)
  values (s.id, s.user_id, 'mercadopago', p_provider_payment_id, p_amount_cents, p_method, v_status,
          case when v_status = 'received' then coalesce(p_paid_at, now()) end, current_date, p_charge)
  on conflict (provider_payment_id) do update set status = excluded.status,
    paid_at = coalesce(public.payments.paid_at, excluded.paid_at), charge_id = coalesce(public.payments.charge_id, excluded.charge_id)
  returning * into pay;

  if v_status = 'received' then
    if pay.applied_at is not null then return 'duplicate'; end if;
    if s.status = 'expired' then return 'ignored_expired'; end if;
    v_base := greatest(coalesce(s.current_period_end, now()), now());
    v_end := v_base + case when pl.interval = 'yearly' then interval '1 year' else interval '1 month' end;
    update public.subscriptions set
      status = case when s.status = 'canceled' then 'canceled' else 'active' end::public.subscription_status,
      current_period_start = case when s.current_period_end is null or s.current_period_end < now() then now() else s.current_period_start end,
      current_period_end = v_end
    where id = s.id;
    update public.payments set applied_at = now() where id = pay.id;
    if p_charge is not null then
      update public.charges set status = 'paid', paid_at = coalesce(p_paid_at, now()), provider_payment_id = p_provider_payment_id where id = p_charge;
    end if;
    insert into public.notifications (user_id, title, body, link, category)
    values (s.user_id, 'Pagamento confirmado', 'Seu acesso foi liberado até ' || to_char(v_end at time zone 'America/Sao_Paulo', 'DD/MM/YYYY') || '.', '/app/assinatura', 'billing');
    return 'applied';
  elsif v_status = 'refunded' and pay.applied_at is not null then
    update public.subscriptions set status = 'expired' where id = s.id;
    return 'refunded';
  end if;
  return 'recorded';
end $$;
revoke execute on function public.billing_apply_payment(uuid, text, text, int, text, timestamptz, uuid) from public, anon, authenticated;
grant execute on function public.billing_apply_payment(uuid, text, text, int, text, timestamptz, uuid) to service_role;

update public.app_settings set value = jsonb_build_object('grace_days', 3, 'provider', 'mercadopago', 'charge_real_payments', false, 'pix_days_before_due', 5)
where key = 'billing';
