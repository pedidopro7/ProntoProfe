-- Auditoria de 01/01/2027. Nenhum dado é apagado.

-- 1) Renovação sem buraco: a rotina diária roda uma vez por dia. Entre a hora do vencimento e a rotina, a assinatura
--    ainda está 'active' com o período encerrado e o professor ficava sem acesso, voltando depois na carência.
--    Agora a carência (billing.grace_days) vale desde o minuto do vencimento.
CREATE OR REPLACE FUNCTION public.has_active_subscription(p_user uuid DEFAULT auth.uid())
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  with u as (select public.effective_user(p_user) as id)
  select exists (
    select 1 from public.subscriptions s, u
    where s.user_id = u.id
      and (s.current_period_start is null or s.current_period_start <= now()
           or (coalesce((public.setting('founders')->>'early_access')::boolean, false)
               and exists (select 1 from public.plans p where p.id = s.plan_id and p.slug = 'fundadora')))
      and (
        (s.status = 'active' and s.current_period_end is null)
        or (s.status = 'trialing' and s.trial_ends_at > now())
        or (s.status in ('active', 'past_due') and s.current_period_end + make_interval(days => coalesce((public.setting('billing')->>'grace_days')::int, 3)) > now())
        or (s.status = 'canceled' and s.current_period_end > now())
      )
  ) and not exists (select 1 from public.profiles p, u where p.id = u.id and p.suspended_at is not null)
$function$;

-- 2) Pagamento confirmado: (a) o plano pago define quantos anos ficam ativos; (b) pagamento atrasado de assinatura
--    cancelada, com outra viva, vira chamado (antes só a expirada).
CREATE OR REPLACE FUNCTION public.billing_apply_payment(p_subscription uuid, p_provider_payment_id text, p_status text, p_amount_cents integer, p_method text, p_paid_at timestamp with time zone DEFAULT NULL::timestamp with time zone, p_charge uuid DEFAULT NULL::uuid)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  s public.subscriptions; pl public.plans; pay public.payments;
  v_status public.payment_status;
  v_cycle interval;
  v_base timestamptz; v_end timestamptz;
  v_email text;
  v_removed int;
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

    if s.status in ('expired', 'canceled') then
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
                jsonb_build_object('payment', p_provider_payment_id, 'amount_cents', p_amount_cents, 'reason', s.status || '_with_other_live'));
        return 'needs_review';
      end if;
    end if;

    -- a segunda série pode ter sido marcada depois de gerar o Pix: vale a quantidade de anos do plano pago
    update public.teacher_grades t set active = false, revoked_at = now()
     where t.user_id = s.user_id and t.active and t.id not in (
       select x.id from public.teacher_grades x where x.user_id = s.user_id and x.active order by x.slot limit pl.max_grades);
    get diagnostics v_removed = row_count;
    if v_removed > 0 then
      perform set_config('prontoprofe.internal', 'on', true);
      update public.profiles set has_dual_position = false where id = s.user_id;
      perform set_config('prontoprofe.internal', 'off', true);
      insert into public.notifications (user_id, title, body, link, category)
      values (s.user_id, 'Seu plano inclui um ano escolar', 'Mantivemos o primeiro ano do seu cadastro. Para ter dois anos, fale com o atendimento sobre o plano de acúmulo de cargo.', '/app/perfil', 'account');
      insert into public.audit_logs (actor_id, action, entity, entity_id, details)
      values (null, 'billing.grades_trimmed', 'subscription', s.id, jsonb_build_object('removed', v_removed, 'max_grades', pl.max_grades));
    end if;

    if s.status = 'expired' then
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
end $function$;

-- 3) Visitante sem login só lê. A RLS já barrava as gravações; agora nem a permissão da tabela existe.
revoke insert, update, delete, truncate, references, trigger on all tables in schema public from anon;
revoke truncate, references, trigger on all tables in schema public from authenticated;
alter default privileges for role postgres in schema public revoke insert, update, delete, truncate, references, trigger on tables from anon;
alter default privileges for role postgres in schema public revoke truncate, references, trigger on tables from authenticated;
revoke execute on function public.guard_material_files(), public.support_ticket_email() from public, anon, authenticated;

-- 4) Política de assinatura: a versão anterior falava em "acesso completo", sem citar a quantidade de atividades do plano.
update public.legal_documents set is_current = false where doc_type = 'subscription' and version <> '2027-01-v1' and is_current;
insert into public.legal_documents (doc_type, version, is_current) values ('subscription', '2027-01-v1', true) on conflict do nothing;
