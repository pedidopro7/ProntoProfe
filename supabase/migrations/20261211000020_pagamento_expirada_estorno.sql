-- 020 — Cobrança: nunca receber dinheiro sem dar acesso; estorno proporcional.
--
-- P0 (auditoria 11/12): pagamento aprovado numa assinatura já 'expired' (ex.: Pix pago no 5º dia após o vencimento,
-- quando o cron já expirou a assinatura) era registrado e devolvia 'ignored_expired' — o professor pagava e ficava sem acesso.
-- Agora:
--   * se o professor NÃO tem outra assinatura viva → a assinatura é reativada por um ciclo a partir de agora ('reactivated');
--   * se tem outra assinatura viva (não dá para reativar: índice subscriptions_one_live) → o pagamento fica registrado,
--     abre-se um chamado de atendimento e um registro de auditoria ('needs_review'), para estorno ou crédito manual.
-- P1: estorno/chargeback de pagamento aplicado expirava a assinatura inteira (inclusive meses já pagos por outros pagamentos).
--   Agora desconta UM ciclo do fim do período; só expira se o período resultante já terminou. Idempotente (refunded_at).

alter table public.payments add column if not exists refunded_at timestamptz;

create or replace function public.billing_apply_payment(
  p_subscription uuid, p_provider_payment_id text, p_status text, p_amount_cents int,
  p_method text, p_paid_at timestamptz default null, p_charge uuid default null
) returns text
language plpgsql security definer set search_path = '' as $$
declare
  s public.subscriptions; pl public.plans; pay public.payments;
  v_status public.payment_status;
  v_cycle interval;
  v_base timestamptz; v_end timestamptz;
  v_email text;
begin
  select * into s from public.subscriptions where id = p_subscription for update;
  if s.id is null then raise exception 'assinatura % não encontrada', p_subscription; end if;
  select * into pl from public.plans where id = s.plan_id;
  v_cycle := case when pl.interval = 'yearly' then interval '1 year' else interval '1 month' end;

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

    if s.status = 'expired' then
      if exists (select 1 from public.subscriptions o where o.user_id = s.user_id and o.id <> s.id
                 and o.status in ('pending','trialing','active','past_due')) then
        -- Não dá para reativar (já existe outra assinatura viva). Nunca silencioso: chamado + auditoria.
        select email into v_email from auth.users where id = s.user_id;
        insert into public.support_tickets (user_id, email, subject, message, status)
        values (s.user_id, coalesce(v_email, ''), 'Pagamento recebido em assinatura encerrada',
                'Pagamento ' || p_provider_payment_id || ' (R$ ' || to_char(p_amount_cents / 100.0, 'FM999990.00')
                || ') foi aprovado numa assinatura já encerrada, e o professor tem outra assinatura ativa. '
                || 'Avaliar estorno ou crédito. (registro automático)', 'open');
        insert into public.audit_logs (actor_id, action, entity, entity_id, details)
        values (null, 'billing.payment_needs_review', 'subscription', s.id,
                jsonb_build_object('payment', p_provider_payment_id, 'amount_cents', p_amount_cents, 'reason', 'expired_with_other_live'));
        return 'needs_review';
      end if;
      v_end := now() + v_cycle;
      update public.subscriptions set status = 'active', current_period_start = now(), current_period_end = v_end,
        canceled_at = null, cancel_at_period_end = false
      where id = s.id;
      update public.payments set applied_at = now() where id = pay.id;
      if p_charge is not null then
        update public.charges set status = 'paid', paid_at = coalesce(p_paid_at, now()), provider_payment_id = p_provider_payment_id where id = p_charge;
      end if;
      insert into public.audit_logs (actor_id, action, entity, entity_id, details)
      values (null, 'billing.subscription_reactivated', 'subscription', s.id, jsonb_build_object('payment', p_provider_payment_id));
      insert into public.notifications (user_id, title, body, link, category)
      values (s.user_id, 'Pagamento confirmado', 'Sua assinatura foi reativada até ' || to_char(v_end at time zone 'America/Sao_Paulo', 'DD/MM/YYYY') || '.', '/app/assinatura', 'billing');
      return 'reactivated';
    end if;

    v_base := greatest(coalesce(s.current_period_end, now()), now());
    v_end := v_base + v_cycle;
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
    if pay.refunded_at is not null then return 'duplicate'; end if;
    update public.payments set refunded_at = now() where id = pay.id;
    v_end := coalesce(s.current_period_end, now()) - v_cycle;
    if v_end <= now() then
      update public.subscriptions set status = 'expired', current_period_end = now() where id = s.id;
    else
      update public.subscriptions set current_period_end = v_end where id = s.id;
    end if;
    insert into public.audit_logs (actor_id, action, entity, entity_id, details)
    values (null, 'billing.payment_refunded', 'subscription', s.id,
            jsonb_build_object('payment', p_provider_payment_id, 'new_period_end', v_end, 'expired', v_end <= now()));
    return 'refunded';
  end if;
  return 'recorded';
end $$;
revoke execute on function public.billing_apply_payment(uuid, text, text, int, text, timestamptz, uuid) from public, anon, authenticated;
grant execute on function public.billing_apply_payment(uuid, text, text, int, text, timestamptz, uuid) to service_role;
