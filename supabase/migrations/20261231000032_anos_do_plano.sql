-- Dois anos escolares só com plano de dois anos. Antes só a fundadora era barrada: quem pagava o plano de um ano
-- podia marcar "acúmulo" no perfil em janeiro/fevereiro e ganhar o segundo ano sem pagar.
-- Não mexe em quem já tem dois anos; vale para as próximas alterações.
create or replace function public.apply_grades(p_user uuid, p_grade_ids uuid[], p_dual boolean, p_source text)
returns void language plpgsql security definer set search_path to '' as $$
declare i int; v_max int;
begin
  select max(p.max_grades) into v_max
    from public.subscriptions s join public.plans p on p.id = s.plan_id
   where s.user_id = p_user
     and (s.status = 'past_due'
          or (s.status = 'trialing' and s.trial_ends_at > now())
          or (s.status in ('active','canceled') and coalesce(s.current_period_end > now(), s.status = 'active')));
  if array_length(p_grade_ids, 1) > v_max then -- sem assinatura (nulo) segue: o checkout já confere o plano
    raise exception 'Seu plano dá acesso a um ano escolar. Para dois anos, é preciso o plano de acúmulo de cargo. Fale com o atendimento.';
  end if;
  update public.teacher_grades set active = false, revoked_at = now() where user_id = p_user and active;
  for i in 1..array_length(p_grade_ids,1) loop
    insert into public.teacher_grades (user_id, grade_id, slot, source) values (p_user, p_grade_ids[i], i, p_source);
  end loop;
  perform set_config('prontoprofe.internal', 'on', true);
  update public.profiles set has_dual_position = p_dual where id = p_user;
  perform set_config('prontoprofe.internal', 'off', true);
end $$;
revoke all on function public.apply_grades(uuid, uuid[], boolean, text) from public, anon, authenticated;
grant execute on function public.apply_grades(uuid, uuid[], boolean, text) to service_role;
