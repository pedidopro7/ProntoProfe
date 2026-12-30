-- 028: oferta fundadora (venda pelo WhatsApp, liberação pelo admin). Aditiva.
-- Regras comerciais em app_settings.founders e no plano oculto "fundadora".
insert into public.plans (slug, name, description, interval, price_cents, max_grades, is_active, is_public, sort_order)
values ('fundadora', 'Fundadora 2027', 'Oferta fundadora: 12 meses, um ano escolar.', 'yearly', 19700, 1, true, false, 90)
on conflict (slug) do nothing;

insert into public.app_settings (key, value, description) values ('founders',
  '{"seats": 50, "starts_on": "2027-02-01", "ends_on": "2028-02-01", "price_pix_cents": 19700, "price_card_cents": 23880, "early_access": false}'::jsonb,
  'Oferta fundadora. seats: vagas; starts_on/ends_on: período de acesso das próximas liberações; early_access: true libera todas as fundadoras antes de starts_on.')
on conflict (key) do nothing;

create table if not exists public.founders (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  created_by uuid references public.profiles(id) on delete set null,
  name text not null check (char_length(name) between 2 and 80),
  email text not null check (email = lower(email) and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' and char_length(email) <= 254),
  whatsapp text not null check (whatsapp ~ '^[1-9][0-9]{9,10}$'),
  grade_id uuid references public.grades(id),
  method text not null check (method in ('pix','card')),
  amount_cents int not null check (amount_cents > 0),
  paid_on date not null,
  notes text check (char_length(notes) <= 500),
  user_id uuid references public.profiles(id) on delete set null,
  subscription_id uuid references public.subscriptions(id) on delete set null,
  activated_at timestamptz,
  canceled_at timestamptz,
  cancel_reason text check (char_length(cancel_reason) <= 300)
);
create unique index if not exists founders_email_live on public.founders (email) where canceled_at is null;
create index if not exists founders_user_idx on public.founders (user_id);
alter table public.founders enable row level security;
revoke all on public.founders from anon, authenticated;
grant select on public.founders to authenticated;
grant all on public.founders to service_role;
create policy admin_read on public.founders for select to authenticated using ((select public.is_admin()));

-- o professor enxerga o nome do próprio plano mesmo quando ele não é público
create policy own_plan_read on public.plans for select to authenticated
  using (exists (select 1 from public.subscriptions s where s.plan_id = plans.id and s.user_id = (select auth.uid())));

-- período que ainda não começou não libera acesso (salvo founders.early_access)
create or replace function public.has_active_subscription(p_user uuid default auth.uid())
returns boolean language sql stable security definer set search_path to '' as $$
  with u as (select public.effective_user(p_user) as id)
  select exists (
    select 1 from public.subscriptions s, u
    where s.user_id = u.id
      and (s.current_period_start is null or s.current_period_start <= now()
           or (coalesce((public.setting('founders')->>'early_access')::boolean, false)
               and exists (select 1 from public.plans p where p.id = s.plan_id and p.slug = 'fundadora')))
      and (
        (s.status = 'active' and (s.current_period_end is null or s.current_period_end > now()))
        or (s.status = 'trialing' and s.trial_ends_at > now())
        or (s.status = 'past_due' and s.current_period_end + make_interval(days => coalesce((public.setting('billing')->>'grace_days')::int, 3)) > now())
        or (s.status = 'canceled' and s.current_period_end > now())
      )
  ) and not exists (select 1 from public.profiles p, u where p.id = u.id and p.suspended_at is not null)
$$;

-- fundadora tem direito a um ano escolar: nem a troca automática de janeiro/fevereiro libera dois
create or replace function public.apply_grades(p_user uuid, p_grade_ids uuid[], p_dual boolean, p_source text)
returns void language plpgsql security definer set search_path to '' as $$
declare i int;
begin
  if array_length(p_grade_ids, 1) > 1 and exists (
    select 1 from public.subscriptions s join public.plans p on p.id = s.plan_id
    where s.user_id = p_user and p.slug = 'fundadora' and s.status in ('active','past_due','canceled') and s.current_period_end > now()) then
    raise exception 'O plano Fundadora dá acesso a um ano escolar. Para dois anos, fale com o atendimento.';
  end if;
  update public.teacher_grades set active = false, revoked_at = now() where user_id = p_user and active;
  for i in 1..array_length(p_grade_ids,1) loop
    insert into public.teacher_grades (user_id, grade_id, slot, source) values (p_user, p_grade_ids[i], i, p_source);
  end loop;
  perform set_config('prontoprofe.internal', 'on', true);
  update public.profiles set has_dual_position = p_dual where id = p_user;
  perform set_config('prontoprofe.internal', 'off', true);
end $$;

-- Interna: tenta ligar a compra à conta com o MESMO e-mail confirmado. Idempotente.
create or replace function public.founder_try_activate(p_id uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare f public.founders; v_uid uuid; v_conf timestamptz; v_onb timestamptz; v_n int; pl public.plans; cfg jsonb; v_sub uuid; v_start timestamptz; v_end timestamptz;
begin
  select * into f from public.founders where id = p_id for update;
  if f.id is null then raise exception 'Fundadora não encontrada.'; end if;
  if f.canceled_at is not null then return 'canceled'; end if;
  if f.activated_at is not null then return 'activated'; end if;
  select u.id, u.email_confirmed_at, p.onboarded_at into v_uid, v_conf, v_onb
    from auth.users u join public.profiles p on p.id = u.id where lower(u.email) = f.email limit 1;
  if v_uid is null then return 'no_account'; end if;
  if v_conf is null then return 'unconfirmed'; end if;
  select count(*) into v_n from public.teacher_grades where user_id = v_uid and active;
  if v_onb is null or v_n = 0 then return 'not_onboarded'; end if;
  if exists (select 1 from public.subscriptions where user_id = v_uid
             and (status in ('trialing','active','past_due') or (status = 'canceled' and current_period_end > now()))) then return 'has_subscription'; end if;
  if v_n > 1 then
    if f.grade_id is null then return 'two_grades'; end if;
    perform public.apply_grades(v_uid, array[f.grade_id], false, 'fundadora');
  end if;
  select * into pl from public.plans where slug = 'fundadora';
  cfg := public.setting('founders');
  v_start := (cfg->>'starts_on')::date::timestamp at time zone 'America/Sao_Paulo';
  v_end := (cfg->>'ends_on')::date::timestamp at time zone 'America/Sao_Paulo';
  if pl.id is null or v_start is null or v_end is null or v_end <= greatest(v_start, now()) then raise exception 'Configuração da oferta fundadora inválida.'; end if;
  -- checkout aberto e não pago sai do caminho; se for pago depois, billing_apply_payment abre chamado
  update public.charges set status = 'canceled' where status in ('creating','pending')
    and subscription_id in (select id from public.subscriptions where user_id = v_uid and status = 'pending');
  update public.subscriptions set status = 'expired' where user_id = v_uid and status = 'pending';
  -- billing_method nulo de propósito: a rotina diária NÃO gera cobrança de renovação para fundadoras
  insert into public.subscriptions (user_id, plan_id, status, price_cents, provider, billing_method, current_period_start, current_period_end)
  values (v_uid, pl.id, 'active', f.amount_cents, 'manual', null, v_start, v_end) returning id into v_sub;
  insert into public.payments (subscription_id, user_id, provider, provider_payment_id, amount_cents, billing_type, status, due_date, paid_at, applied_at)
  values (v_sub, v_uid, 'manual', 'fundadora-' || f.id, f.amount_cents, f.method, 'received', f.paid_on,
          f.paid_on::timestamp at time zone 'America/Sao_Paulo', now());
  update public.founders set user_id = v_uid, subscription_id = v_sub, activated_at = now() where id = f.id;
  insert into public.notifications (user_id, title, body, link, category)
  values (v_uid, 'Sua vaga de fundadora está confirmada', 'Seu acesso vai de ' || to_char(v_start at time zone 'America/Sao_Paulo', 'DD/MM/YYYY') || ' a ' || to_char(v_end at time zone 'America/Sao_Paulo', 'DD/MM/YYYY') || '.', '/app/assinatura', 'billing');
  insert into public.audit_logs (actor_id, action, entity, entity_id, details)
  values (auth.uid(), 'founder.activated', 'founder', f.id::text, jsonb_build_object('subscription', v_sub));
  return 'activated';
end $$;

create or replace function public.founder_register(p_name text, p_email text, p_whatsapp text, p_method text, p_paid_on date, p_grade uuid default null, p_notes text default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_id uuid; cfg jsonb := public.setting('founders'); v_email text := lower(trim(p_email));
begin
  if not public.is_admin() then raise exception 'Acesso negado' using errcode = '42501'; end if;
  perform pg_advisory_xact_lock(hashtext('founders'));
  if (select count(*) from public.founders where canceled_at is null) >= (cfg->>'seats')::int then raise exception 'As vagas de fundadora esgotaram.'; end if;
  if exists (select 1 from public.founders where email = v_email and canceled_at is null) then raise exception 'Este e-mail já tem uma vaga de fundadora.'; end if;
  if p_paid_on is null or p_paid_on > (now() at time zone 'America/Sao_Paulo')::date then raise exception 'Informe a data em que o pagamento foi recebido.'; end if;
  if p_grade is not null and not exists (select 1 from public.grades where id = p_grade and is_active) then raise exception 'Ano escolar inválido.'; end if;
  insert into public.founders (created_by, name, email, whatsapp, grade_id, method, amount_cents, paid_on, notes)
  values (auth.uid(), trim(p_name), v_email, p_whatsapp, p_grade, p_method,
          (cfg->>(case p_method when 'pix' then 'price_pix_cents' else 'price_card_cents' end))::int, p_paid_on, nullif(trim(p_notes), ''))
  returning id into v_id;
  insert into public.audit_logs (actor_id, action, entity, entity_id, details) values (auth.uid(), 'founder.registered', 'founder', v_id::text, jsonb_build_object('method', p_method));
  return jsonb_build_object('id', v_id, 'status', public.founder_try_activate(v_id));
end $$;

-- corrige e-mail/ano antes da liberação e tenta de novo
create or replace function public.founder_retry(p_id uuid, p_email text default null, p_grade uuid default null)
returns text language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'Acesso negado' using errcode = '42501'; end if;
  if p_grade is not null and not exists (select 1 from public.grades where id = p_grade and is_active) then raise exception 'Ano escolar inválido.'; end if;
  if exists (select 1 from public.founders where email = lower(trim(p_email)) and id <> p_id and canceled_at is null) then raise exception 'Este e-mail já tem uma vaga de fundadora.'; end if;
  update public.founders set email = coalesce(lower(nullif(trim(p_email), '')), email), grade_id = coalesce(p_grade, grade_id)
    where id = p_id and activated_at is null and canceled_at is null;
  return public.founder_try_activate(p_id);
end $$;

-- desistência/devolução: tira o acesso e devolve a vaga. O estorno do dinheiro é feito fora do sistema.
create or replace function public.founder_cancel(p_id uuid, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
declare f public.founders;
begin
  if not public.is_admin() then raise exception 'Acesso negado' using errcode = '42501'; end if;
  if char_length(trim(coalesce(p_reason, ''))) < 3 then raise exception 'Informe o motivo do cancelamento.'; end if;
  select * into f from public.founders where id = p_id and canceled_at is null for update;
  if f.id is null then raise exception 'Vaga não encontrada ou já cancelada.'; end if;
  update public.founders set canceled_at = now(), cancel_reason = trim(p_reason) where id = p_id;
  if f.subscription_id is not null then
    update public.subscriptions set status = 'expired', canceled_at = now(), cancel_at_period_end = true where id = f.subscription_id;
    update public.charges set status = 'canceled' where subscription_id = f.subscription_id and status in ('creating','pending');
    update public.payments set status = 'refunded', refunded_at = now() where provider_payment_id = 'fundadora-' || f.id;
  end if;
  insert into public.audit_logs (actor_id, action, entity, entity_id, details) values (auth.uid(), 'founder.canceled', 'founder', p_id::text, jsonb_build_object('reason', trim(p_reason)));
end $$;

-- chamada pela própria professora ao terminar o cadastro
create or replace function public.claim_founder() returns text
language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  if auth.uid() is null then raise exception 'Não autenticado' using errcode = '42501'; end if;
  select f.id into v_id from public.founders f join auth.users u on lower(u.email) = f.email
    where u.id = auth.uid() and u.email_confirmed_at is not null and f.canceled_at is null and f.activated_at is null;
  if v_id is null then return 'none'; end if;
  return public.founder_try_activate(v_id);
end $$;

revoke all on function public.founder_try_activate(uuid) from public, anon, authenticated;
revoke all on function public.founder_register(text,text,text,text,date,uuid,text), public.founder_retry(uuid,text,uuid), public.founder_cancel(uuid,text), public.claim_founder() from public, anon;
grant execute on function public.founder_register(text,text,text,text,date,uuid,text), public.founder_retry(uuid,text,uuid), public.founder_cancel(uuid,text), public.claim_founder() to authenticated;
