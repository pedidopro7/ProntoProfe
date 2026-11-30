-- ProntoProfe — funções de negócio, gatilhos e Row Level Security
-- Regra de ouro: autorização SEMPRE no banco/servidor; a interface apenas reflete.

-- =========================================================
-- Utilidades
-- =========================================================
create or replace function public.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin new.updated_at = now(); return new; end $$;

create trigger t_profiles_upd before update on public.profiles for each row execute function public.touch_updated_at();
create trigger t_subs_upd before update on public.subscriptions for each row execute function public.touch_updated_at();
create trigger t_pay_upd before update on public.payments for each row execute function public.touch_updated_at();
create trigger t_mat_upd before update on public.materials for each row execute function public.touch_updated_at();
create trigger t_lp_upd before update on public.lesson_plans for each row execute function public.touch_updated_at();
create trigger t_rep_upd before update on public.reports for each row execute function public.touch_updated_at();
create trigger t_tk_upd before update on public.support_tickets for each row execute function public.touch_updated_at();

create or replace function public.setting(p_key text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select value from public.app_settings where key = p_key
$$;

-- =========================================================
-- Papéis
-- =========================================================
create or replace function public.current_role_name() returns public.user_role
language sql stable security definer set search_path = '' as $$
  select role from public.profiles where id = auth.uid()
$$;

create or replace function public.is_staff() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select role in ('editor','reviewer','admin') from public.profiles where id = auth.uid()), false)
$$;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select role = 'admin' from public.profiles where id = auth.uid()), false)
$$;

-- Impede que o próprio usuário altere campos sensíveis do perfil
create or replace function public.guard_profile_update() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is not null and not public.is_admin() then
    if new.role is distinct from old.role
       or new.license_code is distinct from old.license_code
       or new.network_id is distinct from old.network_id
       or new.has_dual_position is distinct from old.has_dual_position
       or new.onboarded_at is distinct from old.onboarded_at
       or new.suspended_at is distinct from old.suspended_at
       or new.suspension_reason is distinct from old.suspension_reason then
      if current_setting('prontoprofe.internal', true) is distinct from 'on' then
        raise exception 'Campo protegido: utilize o fluxo oficial de alteração.' using errcode = '42501';
      end if;
    end if;
  end if;
  return new;
end $$;
create trigger t_profiles_guard before update on public.profiles for each row execute function public.guard_profile_update();

-- Criação automática do perfil
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_code text;
begin
  loop
    v_code := 'PP-' || lpad((floor(random()*1000000))::int::text, 6, '0');
    exit when not exists (select 1 from public.profiles where license_code = v_code);
  end loop;
  insert into public.profiles (id, full_name, license_code)
  values (new.id, nullif(new.raw_user_meta_data->>'full_name',''), v_code);
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

-- =========================================================
-- Assinatura e acesso por ano escolar
-- =========================================================
create or replace function public.has_active_subscription(p_user uuid default auth.uid()) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.subscriptions s
    where s.user_id = p_user
      and (
        (s.status = 'active' and (s.current_period_end is null or s.current_period_end > now()))
        or (s.status = 'trialing' and s.trial_ends_at > now())
        or (s.status = 'past_due' and s.current_period_end + make_interval(days => coalesce((public.setting('billing')->>'grace_days')::int, 3)) > now())
        -- cancelada mas paga até o fim do ciclo
        or (s.status = 'canceled' and s.current_period_end > now())
      )
  ) and not exists (select 1 from public.profiles p where p.id = p_user and p.suspended_at is not null)
$$;

create or replace function public.has_grade(p_grade uuid, p_user uuid default auth.uid()) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.teacher_grades tg where tg.user_id = p_user and tg.grade_id = p_grade and tg.active)
$$;

-- Pode baixar arquivo deste ano escolar?
create or replace function public.can_download_grade(p_grade uuid, p_user uuid default auth.uid()) returns boolean
language sql stable security definer set search_path = '' as $$
  select public.has_grade(p_grade, p_user) and public.has_active_subscription(p_user)
$$;

-- Visibilidade de materiais para o professor
create or replace function public.material_visible(m public.materials) returns boolean
language sql stable security definer set search_path = '' as $$
  select m.status = 'published'
     and coalesce(m.published_at, now()) <= now()
     and (m.is_free_sample or public.has_grade(m.grade_id))
     and (
       -- disponibilidade de meses anteriores configurável
       coalesce((public.setting('catalog')->>'show_previous_months')::boolean, true)
       or m.reference_month is null
       or m.reference_month >= extract(month from now())::int
       or m.is_free_sample
     )
$$;

-- =========================================================
-- Onboarding
-- =========================================================
create or replace function public.complete_onboarding(
  p_full_name text, p_network uuid, p_grade_ids uuid[], p_dual boolean, p_legal_doc_ids uuid[] default '{}', p_marketing boolean default false
) returns void
language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := auth.uid(); v_n int; i int;
begin
  if v_uid is null then raise exception 'Não autenticado' using errcode='42501'; end if;
  if exists (select 1 from public.teacher_grades where user_id = v_uid and active) then
    raise exception 'Onboarding já concluído. Solicite a alteração de série pelo seu perfil.' using errcode='P0001';
  end if;
  if char_length(trim(coalesce(p_full_name,''))) < 2 then raise exception 'Informe seu nome.'; end if;
  if not exists (select 1 from public.networks where id = p_network and is_commercially_available) then
    raise exception 'Rede de ensino indisponível.';
  end if;
  v_n := coalesce(array_length(p_grade_ids,1),0);
  if v_n = 0 or v_n > 2 then raise exception 'Selecione um ou dois anos escolares.'; end if;
  if v_n = 2 and not p_dual then raise exception 'Dois anos escolares exigem acúmulo de cargo.'; end if;
  if v_n = 2 and p_grade_ids[1] = p_grade_ids[2] then raise exception 'Anos escolares repetidos.'; end if;
  if (select count(*) from public.grades where id = any(p_grade_ids) and network_id = p_network and is_active) <> v_n then
    raise exception 'Ano escolar inválido para a rede.';
  end if;
  if not exists (select 1 from public.legal_documents d where d.id = any(p_legal_doc_ids) and d.is_current and d.doc_type = 'terms')
     or not exists (select 1 from public.legal_documents d where d.id = any(p_legal_doc_ids) and d.is_current and d.doc_type = 'privacy') then
    raise exception 'É necessário aceitar os Termos de Uso e a Política de Privacidade.';
  end if;

  perform set_config('prontoprofe.internal', 'on', true);
  update public.profiles set full_name = trim(p_full_name), network_id = p_network,
    has_dual_position = p_dual, onboarded_at = now(), marketing_opt_in = coalesce(p_marketing,false)
  where id = v_uid;
  perform set_config('prontoprofe.internal', 'off', true);

  for i in 1..v_n loop
    insert into public.teacher_grades (user_id, grade_id, slot, source) values (v_uid, p_grade_ids[i], i, 'onboarding');
  end loop;

  insert into public.consents (user_id, legal_document_id)
  select v_uid, d.id from public.legal_documents d where d.id = any(p_legal_doc_ids) and d.is_current
  on conflict do nothing;

  insert into public.audit_logs (actor_id, action, entity, entity_id, details)
  values (v_uid, 'onboarding.completed', 'profile', v_uid::text, jsonb_build_object('grades', p_grade_ids, 'dual', p_dual));
end $$;

-- =========================================================
-- Alteração de séries (antiabuso)
-- =========================================================
create or replace function public.apply_grades(p_user uuid, p_grade_ids uuid[], p_dual boolean, p_source text) returns void
language plpgsql security definer set search_path = '' as $$
declare i int;
begin
  update public.teacher_grades set active = false, revoked_at = now() where user_id = p_user and active;
  for i in 1..array_length(p_grade_ids,1) loop
    insert into public.teacher_grades (user_id, grade_id, slot, source) values (p_user, p_grade_ids[i], i, p_source);
  end loop;
  perform set_config('prontoprofe.internal', 'on', true);
  update public.profiles set has_dual_position = p_dual where id = p_user;
  perform set_config('prontoprofe.internal', 'off', true);
end $$;
revoke all on function public.apply_grades(uuid, uuid[], boolean, text) from public, anon, authenticated;

create or replace function public.request_grade_change(p_grade_ids uuid[], p_dual boolean, p_reason text)
returns public.grade_change_requests
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_cfg jsonb := coalesce(public.setting('grade_change'), '{}'::jsonb);
  v_prev uuid[];
  v_n int := coalesce(array_length(p_grade_ids,1),0);
  v_network uuid;
  v_year_count int;
  v_auto boolean := false;
  v_req public.grade_change_requests;
begin
  if v_uid is null then raise exception 'Não autenticado' using errcode='42501'; end if;
  select network_id into v_network from public.profiles where id = v_uid;
  if v_n = 0 or v_n > 2 then raise exception 'Selecione um ou dois anos escolares.'; end if;
  if v_n = 2 and not p_dual then raise exception 'Dois anos escolares exigem acúmulo de cargo.'; end if;
  if v_n = 2 and p_grade_ids[1] = p_grade_ids[2] then raise exception 'Anos escolares repetidos.'; end if;
  if (select count(*) from public.grades where id = any(p_grade_ids) and network_id = v_network and is_active) <> v_n then
    raise exception 'Ano escolar inválido.';
  end if;
  if exists (select 1 from public.grade_change_requests where user_id = v_uid and status = 'pending') then
    raise exception 'Você já possui uma solicitação em análise.';
  end if;

  select coalesce(array_agg(grade_id order by slot), '{}') into v_prev from public.teacher_grades where user_id = v_uid and active;
  if v_prev = p_grade_ids then raise exception 'Nenhuma alteração solicitada.'; end if;

  select count(*) into v_year_count from public.grade_change_requests
   where user_id = v_uid and created_at >= date_trunc('year', now()) and status <> 'canceled';
  if v_year_count >= coalesce((v_cfg->>'max_requests_per_year')::int, 3) then
    raise exception 'Limite anual de solicitações atingido. Fale com o atendimento.';
  end if;

  -- Aprovação automática: janela de início de ano letivo, 1x por ano, ou remoção pura de um ano (redução de acesso)
  if (p_grade_ids <@ v_prev) then
    v_auto := true;
  elsif extract(month from now())::int = any (
          coalesce((select array_agg(x::int) from jsonb_array_elements_text(v_cfg->'free_window_months') x), array[1,2]))
        and not exists (select 1 from public.grade_change_requests where user_id = v_uid and auto_approved
                        and created_at >= date_trunc('year', now())) then
    v_auto := true;
  end if;

  insert into public.grade_change_requests (user_id, requested_grade_ids, previous_grade_ids, wants_dual_position, reason, status, auto_approved, reviewed_at)
  values (v_uid, p_grade_ids, v_prev, p_dual, left(p_reason, 1000),
          case when v_auto then 'approved' else 'pending' end::public.grade_request_status, v_auto, case when v_auto then now() end)
  returning * into v_req;

  if v_auto then perform public.apply_grades(v_uid, p_grade_ids, p_dual, 'auto_change'); end if;

  insert into public.audit_logs (actor_id, action, entity, entity_id, details)
  values (v_uid, 'grade_change.requested', 'grade_change_request', v_req.id::text, jsonb_build_object('auto', v_auto));

  -- alerta de possível abuso: muitas solicitações
  if v_year_count + 1 >= 3 then
    insert into public.abuse_alerts (user_id, alert_type, details)
    values (v_uid, 'frequent_grade_changes', jsonb_build_object('requests_this_year', v_year_count + 1));
  end if;
  return v_req;
end $$;

create or replace function public.review_grade_change(p_request uuid, p_approve boolean, p_note text)
returns void language plpgsql security definer set search_path = '' as $$
declare r public.grade_change_requests;
begin
  if not public.is_admin() then raise exception 'Acesso negado' using errcode='42501'; end if;
  select * into r from public.grade_change_requests where id = p_request for update;
  if r.status <> 'pending' then raise exception 'Solicitação já analisada.'; end if;
  update public.grade_change_requests set status = case when p_approve then 'approved' else 'rejected' end::public.grade_request_status,
    reviewed_by = auth.uid(), reviewed_at = now(), review_note = p_note where id = p_request;
  if p_approve then perform public.apply_grades(r.user_id, r.requested_grade_ids, r.wants_dual_position, 'admin_approved'); end if;
  insert into public.notifications (user_id, title, body, link, category)
  values (r.user_id, case when p_approve then 'Alteração de série aprovada' else 'Alteração de série não aprovada' end,
          coalesce(p_note, ''), '/app/perfil', 'account');
  insert into public.audit_logs (actor_id, action, entity, entity_id, details)
  values (auth.uid(), 'grade_change.reviewed', 'grade_change_request', p_request::text, jsonb_build_object('approved', p_approve));
end $$;

-- =========================================================
-- Fluxo editorial
-- =========================================================
create or replace function public.set_material_status(p_material uuid, p_status public.editorial_status, p_note text default null, p_scheduled timestamptz default null)
returns void language plpgsql security definer set search_path = '' as $$
declare v_role public.user_role := public.current_role_name(); v_from public.editorial_status;
begin
  if v_role is null or v_role = 'teacher' then raise exception 'Acesso negado' using errcode='42501'; end if;
  -- Apenas revisores pedagógicos/admin aprovam e publicam
  if p_status in ('approved','scheduled','published') and v_role not in ('reviewer','admin') then
    raise exception 'Somente a revisão pedagógica pode aprovar ou publicar.' using errcode='42501';
  end if;
  select status into v_from from public.materials where id = p_material for update;
  if v_from is null then raise exception 'Material não encontrado'; end if;
  if p_status in ('scheduled','published') and v_from not in ('approved','scheduled','published','archived') then
    raise exception 'O material precisa ser aprovado antes da publicação.';
  end if;
  if p_status = 'scheduled' and p_scheduled is null then raise exception 'Informe a data de agendamento.'; end if;
  if p_status in ('scheduled','published') and not exists (
     select 1 from public.material_files f where f.material_id = p_material and f.file_role = 'main' and f.is_current) then
    raise exception 'Envie o PDF principal antes de publicar.';
  end if;

  update public.materials set status = p_status, updated_by = auth.uid(),
    scheduled_for = case when p_status = 'scheduled' then p_scheduled else scheduled_for end,
    published_at = case when p_status = 'published' then coalesce(published_at, now())
                        when p_status = 'scheduled' then p_scheduled else published_at end,
    archived_at = case when p_status = 'archived' then now() else null end
  where id = p_material;
  insert into public.material_status_history (material_id, from_status, to_status, changed_by, note)
  values (p_material, v_from, p_status, auth.uid(), p_note);
end $$;

-- publica agendados (chamado por cron/rota)
create or replace function public.publish_due_materials() returns int
language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  with u as (
    update public.materials set status = 'published' where status = 'scheduled' and scheduled_for <= now() returning id
  ) select count(*) into n from u;
  return n;
end $$;
revoke all on function public.publish_due_materials() from public, anon, authenticated;

-- =========================================================
-- Rate limit (usado pelas rotas do servidor via service role)
-- =========================================================
create or replace function public.hit_rate_limit(p_bucket text, p_max int, p_window_seconds int) returns boolean
language plpgsql security definer set search_path = '' as $$
declare v_start timestamptz := to_timestamp(floor(extract(epoch from now()) / p_window_seconds) * p_window_seconds);
        v_hits int;
begin
  insert into public.rate_limits (bucket, window_start, hits) values (p_bucket, v_start, 1)
  on conflict (bucket, window_start) do update set hits = public.rate_limits.hits + 1
  returning hits into v_hits;
  return v_hits <= p_max;
end $$;
revoke all on function public.hit_rate_limit(text, int, int) from public, anon, authenticated;

-- =========================================================
-- Métricas administrativas
-- =========================================================
create or replace function public.admin_metrics() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare j jsonb;
begin
  if not public.is_staff() then raise exception 'Acesso negado' using errcode='42501'; end if;
  select jsonb_build_object(
    'total_users', (select count(*) from public.profiles where role = 'teacher'),
    'onboarded_users', (select count(*) from public.profiles where role = 'teacher' and onboarded_at is not null),
    'active_subscribers', (select count(distinct user_id) from public.subscriptions where status in ('active','trialing')),
    'new_subscriptions_30d', (select count(*) from public.subscriptions where created_at > now() - interval '30 days' and status <> 'pending'),
    'cancellations_30d', (select count(*) from public.subscriptions where canceled_at > now() - interval '30 days'),
    'past_due', (select count(*) from public.subscriptions where status = 'past_due'),
    'mrr_cents', (select coalesce(sum(case when p.interval = 'yearly' then s.price_cents / 12 else s.price_cents end),0)
                  from public.subscriptions s join public.plans p on p.id = s.plan_id where s.status = 'active'),
    'received_30d_cents', (select coalesce(sum(amount_cents),0) from public.payments where status in ('confirmed','received') and paid_at > now() - interval '30 days'),
    'downloads_30d', (select count(*) from public.downloads where created_at > now() - interval '30 days'),
    'published_materials', (select count(*) from public.materials where status = 'published'),
    'pending_review', (select count(*) from public.materials where status = 'awaiting_review'),
    'pending_grade_requests', (select count(*) from public.grade_change_requests where status = 'pending'),
    'open_abuse_alerts', (select count(*) from public.abuse_alerts where status = 'open'),
    'open_tickets', (select count(*) from public.support_tickets where status <> 'closed'),
    'top_materials', (select coalesce(jsonb_agg(t),'[]') from (
        select m.title, count(*) as downloads from public.downloads d join public.materials m on m.id = d.material_id
        where d.created_at > now() - interval '30 days' group by m.title order by 2 desc limit 5) t),
    'grades_usage', (select coalesce(jsonb_agg(t),'[]') from (
        select g.name, count(*) as teachers from public.teacher_grades tg join public.grades g on g.id = tg.grade_id
        where tg.active group by g.name, g.position order by g.position) t),
    'subjects_usage', (select coalesce(jsonb_agg(t),'[]') from (
        select s.name, count(*) as downloads from public.downloads d join public.materials m on m.id = d.material_id
        join public.subjects s on s.id = m.subject_id where d.created_at > now() - interval '30 days'
        group by s.name order by 2 desc) t),
    'tools_usage', jsonb_build_object(
        'lesson_plans', (select count(*) from public.lesson_plans),
        'reports', (select count(*) from public.reports),
        'personal_events', (select count(*) from public.personal_events))
  ) into j;
  return j;
end $$;

-- =========================================================
-- RLS
-- =========================================================
do $$ declare t text;
begin
  foreach t in array array['app_settings','networks','grades','subjects','grade_subjects','curriculum_documents','curriculum_versions',
    'learning_objectives','profiles','teacher_grades','grade_change_requests','plans','coupons','subscriptions','payments',
    'webhook_events','materials','material_files','material_objectives','material_status_history','favorites','collections',
    'collection_items','downloads','lesson_plans','reports','calendar_events','personal_events','notifications','notification_reads',
    'support_tickets','legal_documents','consents','user_devices','abuse_alerts','audit_logs','rate_limits']
  loop execute format('alter table public.%I enable row level security', t); end loop;
end $$;

-- Catálogo público (estrutura curricular)
create policy read_all on public.networks for select using (true);
create policy read_all on public.grades for select using (true);
create policy read_all on public.subjects for select using (true);
create policy read_all on public.grade_subjects for select using (true);
create policy read_all on public.curriculum_documents for select using (true);
create policy read_all on public.curriculum_versions for select using (true);
create policy read_all on public.learning_objectives for select using (true);
create policy read_all on public.legal_documents for select using (true);
create policy read_public on public.plans for select using (is_active and is_public or public.is_staff());
create policy read_all on public.calendar_events for select using (true);

-- Escrita curricular / catálogo: somente admin (editores podem objetivos)
create policy admin_write on public.networks for all using (public.is_admin()) with check (public.is_admin());
create policy admin_write on public.grades for all using (public.is_admin()) with check (public.is_admin());
create policy admin_write on public.subjects for all using (public.is_admin()) with check (public.is_admin());
create policy admin_write on public.grade_subjects for all using (public.is_admin()) with check (public.is_admin());
create policy staff_write on public.curriculum_documents for all using (public.is_staff()) with check (public.is_staff());
create policy staff_write on public.curriculum_versions for all using (public.is_staff()) with check (public.is_staff());
create policy staff_write on public.learning_objectives for all using (public.is_staff()) with check (public.is_staff());
create policy admin_write on public.legal_documents for all using (public.is_admin()) with check (public.is_admin());
create policy admin_write on public.plans for all using (public.is_admin()) with check (public.is_admin());
create policy admin_all on public.coupons for all using (public.is_admin()) with check (public.is_admin());
create policy staff_write on public.calendar_events for all using (public.is_staff()) with check (public.is_staff());
create policy admin_all on public.app_settings for all using (public.is_admin()) with check (public.is_admin());

-- Perfis
create policy own_read on public.profiles for select using (id = auth.uid() or public.is_staff());
create policy own_update on public.profiles for update using (id = auth.uid() or public.is_admin()) with check (id = auth.uid() or public.is_admin());

create policy own_read on public.teacher_grades for select using (user_id = auth.uid() or public.is_staff());
-- sem insert/update para o cliente: apenas via funções

create policy own_read on public.grade_change_requests for select using (user_id = auth.uid() or public.is_staff());
create policy own_cancel on public.grade_change_requests for update
  using (user_id = auth.uid() and status = 'pending') with check (user_id = auth.uid() and status = 'canceled');

-- Assinaturas e pagamentos: leitura própria; escrita só pelo servidor (service role)
create policy own_read on public.subscriptions for select using (user_id = auth.uid() or public.is_admin());
create policy own_read on public.payments for select using (user_id = auth.uid() or public.is_admin());
create policy admin_read on public.webhook_events for select using (public.is_admin());

-- Materiais
create policy visible_read on public.materials for select using (public.material_visible(materials) or public.is_staff());
create policy staff_insert on public.materials for insert with check (public.is_staff() and status in ('draft','in_production','awaiting_review'));
create policy staff_update on public.materials for update using (public.is_staff())
  with check (public.is_staff() and (status not in ('approved','scheduled','published') or public.current_role_name() in ('reviewer','admin')));
create policy admin_delete on public.materials for delete using (public.is_admin());

-- Arquivos: metadados apenas para staff (caminhos de storage nunca vão ao professor)
create policy staff_all on public.material_files for all using (public.is_staff()) with check (public.is_staff());
create policy read_objectives on public.material_objectives for select using (
  public.is_staff() or exists (select 1 from public.materials m where m.id = material_id and public.material_visible(m)));
create policy staff_write on public.material_objectives for all using (public.is_staff()) with check (public.is_staff());
create policy staff_read on public.material_status_history for select using (public.is_staff());

-- Biblioteca pessoal
create policy own_all on public.favorites for all using (user_id = auth.uid())
  with check (user_id = auth.uid() and exists (select 1 from public.materials m where m.id = material_id and public.material_visible(m)));
create policy own_all on public.collections for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy own_all on public.collection_items for all
  using (exists (select 1 from public.collections c where c.id = collection_id and c.user_id = auth.uid()))
  with check (exists (select 1 from public.collections c where c.id = collection_id and c.user_id = auth.uid())
              and exists (select 1 from public.materials m where m.id = material_id and public.material_visible(m)));
create policy own_read on public.downloads for select using (user_id = auth.uid() or public.is_staff());

-- Ferramentas
create policy own_all on public.lesson_plans for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy own_all on public.reports for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy own_all on public.personal_events for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Notificações
create policy own_read on public.notifications for select using (
  user_id = auth.uid() or (user_id is null and (network_id is null or network_id = (select network_id from public.profiles where id = auth.uid())))
  or public.is_staff());
create policy staff_write on public.notifications for insert with check (public.is_staff());
create policy staff_delete on public.notifications for delete using (public.is_staff());
create policy own_all on public.notification_reads for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Suporte
create policy own_read on public.support_tickets for select using (user_id = auth.uid() or public.is_staff());
create policy own_insert on public.support_tickets for insert with check (user_id = auth.uid() and status = 'open' and admin_reply is null);
create policy staff_update on public.support_tickets for update using (public.is_staff()) with check (public.is_staff());

-- Consentimentos, dispositivos, alertas, auditoria
create policy own_read on public.consents for select using (user_id = auth.uid() or public.is_admin());
create policy own_insert on public.consents for insert with check (user_id = auth.uid());
create policy own_read on public.user_devices for select using (user_id = auth.uid() or public.is_admin());
create policy own_delete on public.user_devices for delete using (user_id = auth.uid());
create policy admin_all on public.abuse_alerts for all using (public.is_admin()) with check (public.is_admin());
create policy own_read on public.abuse_alerts for select using (user_id = auth.uid());
create policy admin_read on public.audit_logs for select using (public.is_admin());
-- rate_limits: sem políticas (somente service role)

-- Funções expostas ao cliente autenticado
revoke execute on function public.complete_onboarding(text, uuid, uuid[], boolean, uuid[], boolean) from anon;
revoke execute on function public.request_grade_change(uuid[], boolean, text) from anon;
revoke execute on function public.review_grade_change(uuid, boolean, text) from anon;
revoke execute on function public.set_material_status(uuid, public.editorial_status, text, timestamptz) from anon;
revoke execute on function public.admin_metrics() from anon;

-- =========================================================
-- Storage: buckets privados. Nenhuma política de leitura para
-- professores: os PDFs originais só saem pelo servidor, personalizados.
-- =========================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('materials-private', 'materials-private', false, 52428800, array['application/pdf']),
       ('material-covers', 'material-covers', true, 5242880, array['image/png','image/jpeg','image/webp'])
on conflict (id) do nothing;

create policy staff_upload_private on storage.objects for insert to authenticated
  with check (bucket_id in ('materials-private','material-covers') and public.is_staff());
create policy staff_read_private on storage.objects for select to authenticated
  using (bucket_id = 'materials-private' and public.is_staff());
create policy staff_update_private on storage.objects for update to authenticated
  using (bucket_id in ('materials-private','material-covers') and public.is_staff());
create policy staff_delete_private on storage.objects for delete to authenticated
  using (bucket_id in ('materials-private','material-covers') and public.is_admin());
