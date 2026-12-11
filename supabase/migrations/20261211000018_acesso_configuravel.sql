-- Modelo comercial configurável: o que é gratuito e o que é só do assinante fica em app_settings.access,
-- editável no Admin → Configurações. A regra é aplicada NO BANCO (função + triggers), não só na tela.
-- Assinantes (has_active_subscription, inclusive carência) e equipe têm acesso total — nada muda para eles.
-- Conteúdo já criado continua acessível (leitura, edição, impressão, exportação): os limites valem só para CRIAR.

insert into public.app_settings (key, value, description) values ('access', '{
  "planner": {"free_per_month": 3, "week_builder_free": false},
  "reports": {"free_per_month": 2, "class_batch_free": false},
  "calendar": {"personal_events_free": true}
}'::jsonb, 'Gratuito × assinante. free_per_month: quantos itens a conta gratuita cria por mês (null = sem limite, 0 = só assinantes). *_free: recurso liberado para a conta gratuita (true/false). Assinantes e equipe: sem limites.')
on conflict (key) do nothing;

-- Decide se o usuário atual pode usar um recurso. Volátil: dentro de um INSERT de várias linhas enxerga as anteriores.
create or replace function public.feature_gate(p_feature text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  cfg jsonb := coalesce((select value from public.app_settings where key = 'access'), '{}'::jsonb);
  month_start timestamptz := date_trunc('month', now() at time zone 'America/Sao_Paulo') at time zone 'America/Sao_Paulo';
  lim int; used int; flag text;
begin
  if uid is null then return jsonb_build_object('allowed', false, 'reason', 'login'); end if;
  if public.is_staff() or public.has_active_subscription(uid) then
    return jsonb_build_object('allowed', true, 'subscriber', true);
  end if;
  case p_feature
    when 'planner.create' then
      lim := (cfg #>> '{planner,free_per_month}')::int;
      select count(*) into used from public.lesson_plans where user_id = uid and created_at >= month_start;
    when 'reports.create' then
      lim := (cfg #>> '{reports,free_per_month}')::int;
      select count(*) into used from public.reports where user_id = uid and created_at >= month_start;
    when 'planner.week_builder' then flag := cfg #>> '{planner,week_builder_free}';
    when 'reports.class_batch' then flag := cfg #>> '{reports,class_batch_free}';
    when 'calendar.personal_events' then flag := cfg #>> '{calendar,personal_events_free}';
    else raise exception 'Recurso desconhecido: %', p_feature;
  end case;
  if p_feature in ('planner.create', 'reports.create') then
    return jsonb_build_object('allowed', lim is null or used < lim, 'limit', lim, 'used', used, 'subscriber', false);
  end if;
  return jsonb_build_object('allowed', coalesce(flag::boolean, true), 'subscriber', false);
end $$;
revoke execute on function public.feature_gate(text) from public, anon;
grant execute on function public.feature_gate(text) to authenticated;

-- Aplicação no banco: criar planejamento/relatório/compromisso respeita o limite da conta gratuita.
create or replace function public.enforce_free_access() returns trigger
language plpgsql security definer set search_path = '' as $$
declare f text; g jsonb;
begin
  if auth.uid() is null then return new; end if; -- scripts/serviço
  f := case tg_table_name when 'lesson_plans' then 'planner.create' when 'reports' then 'reports.create' else 'calendar.personal_events' end;
  g := public.feature_gate(f);
  if not coalesce((g ->> 'allowed')::boolean, false) then
    raise exception 'LIMITE_GRATUITO:%', f using errcode = 'P0001';
  end if;
  return new;
end $$;
revoke execute on function public.enforce_free_access() from public, anon, authenticated;

drop trigger if exists t_lesson_plans_access on public.lesson_plans;
create trigger t_lesson_plans_access before insert on public.lesson_plans for each row execute function public.enforce_free_access();
drop trigger if exists t_reports_access on public.reports;
create trigger t_reports_access before insert on public.reports for each row execute function public.enforce_free_access();
drop trigger if exists t_personal_events_access on public.personal_events;
create trigger t_personal_events_access before insert on public.personal_events for each row execute function public.enforce_free_access();
