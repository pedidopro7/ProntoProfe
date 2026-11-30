-- Endurecimento: funções com parâmetro de usuário não podem vazar dados de terceiros.
-- Quando chamadas por um cliente (anon/authenticated), p_user é forçado para auth.uid(),
-- exceto para staff. O service role (servidor) pode consultar qualquer usuário.
create or replace function public.effective_user(p_user uuid) returns uuid
language sql stable security definer set search_path = '' as $$
  select case
    when coalesce(auth.role(), '') = 'service_role' then p_user
    when p_user is null or p_user = auth.uid() then auth.uid()
    when public.is_staff() then p_user
    else auth.uid() end
$$;

create or replace function public.has_active_subscription(p_user uuid default auth.uid()) returns boolean
language sql stable security definer set search_path = '' as $$
  with u as (select public.effective_user(p_user) as id)
  select exists (
    select 1 from public.subscriptions s, u
    where s.user_id = u.id
      and (
        (s.status = 'active' and (s.current_period_end is null or s.current_period_end > now()))
        or (s.status = 'trialing' and s.trial_ends_at > now())
        or (s.status = 'past_due' and s.current_period_end + make_interval(days => coalesce((public.setting('billing')->>'grace_days')::int, 3)) > now())
        or (s.status = 'canceled' and s.current_period_end > now())
      )
  ) and not exists (select 1 from public.profiles p, u where p.id = u.id and p.suspended_at is not null)
$$;

create or replace function public.has_grade(p_grade uuid, p_user uuid default auth.uid()) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.teacher_grades tg
                 where tg.user_id = public.effective_user(p_user) and tg.grade_id = p_grade and tg.active)
$$;

create or replace function public.can_download_grade(p_grade uuid, p_user uuid default auth.uid()) returns boolean
language sql stable security definer set search_path = '' as $$
  select public.has_grade(p_grade, p_user) and public.has_active_subscription(p_user)
$$;

-- Configurações: somente chaves não sensíveis são legíveis por clientes
create or replace function public.setting(p_key text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select value from public.app_settings where key = p_key
$$;

-- Gatilhos não devem ser chamáveis via API
revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.guard_profile_update() from public, anon, authenticated;
revoke execute on function public.touch_updated_at() from public, anon, authenticated;

-- Funções de ação: apenas usuários autenticados
revoke execute on function public.complete_onboarding(text, uuid, uuid[], boolean, uuid[], boolean) from public, anon;
revoke execute on function public.request_grade_change(uuid[], boolean, text) from public, anon;
revoke execute on function public.review_grade_change(uuid, boolean, text) from public, anon;
revoke execute on function public.set_material_status(uuid, public.editorial_status, text, timestamptz) from public, anon;
revoke execute on function public.admin_metrics() from public, anon;
revoke execute on function public.apply_grades(uuid, uuid[], boolean, text) from public, anon, authenticated;
revoke execute on function public.publish_due_materials() from public, anon, authenticated;
revoke execute on function public.hit_rate_limit(text, int, int) from public, anon, authenticated;
grant execute on function public.complete_onboarding(text, uuid, uuid[], boolean, uuid[], boolean) to authenticated;
grant execute on function public.request_grade_change(uuid[], boolean, text) to authenticated;
grant execute on function public.review_grade_change(uuid, boolean, text) to authenticated;
grant execute on function public.set_material_status(uuid, public.editorial_status, text, timestamptz) to authenticated;
grant execute on function public.admin_metrics() to authenticated;
grant execute on function public.publish_due_materials() to service_role;
grant execute on function public.hit_rate_limit(text, int, int) to service_role;
grant execute on function public.apply_grades(uuid, uuid[], boolean, text) to service_role;
-- Helpers (is_staff, has_grade, material_visible...) permanecem executáveis: são usados nas políticas RLS
-- e só retornam informações do próprio usuário.
