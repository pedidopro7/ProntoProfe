-- 013: revisão pedagógica obrigatória antes da aprovação/publicação.
-- Nenhum material é aprovado só por ter sido gerado/importado: a aprovação exige uma revisão
-- registrada (pessoa + checklist completo). Não altera nem remove dados existentes.

-- Formato didático (para conferir diversidade a cada bloco de 10 atividades)
alter table public.materials add column if not exists activity_format text
  check (activity_format is null or activity_format in (
    'completar','ligar_relacionar','multipla_escolha','producao_escrita','leitura_interpretacao',
    'desenho_ilustracao','recorte_colagem','calculo_problema','tabela_grafico','classificar_ordenar',
    'jogo_desafio','pesquisa_entrevista','observacao_experimento','movimento_corporal','oralidade'));

create table if not exists public.material_reviews (
  id uuid primary key default gen_random_uuid(),
  material_id uuid not null references public.materials(id) on delete cascade,
  reviewer_id uuid not null references public.profiles(id),
  decision text not null check (decision in ('approved','changes_requested')),
  criteria jsonb not null default '{}'::jsonb,
  notes text check (notes is null or length(notes) <= 3000),
  material_version int,
  created_at timestamptz not null default now()
);
create index if not exists material_reviews_material_idx on public.material_reviews (material_id, created_at desc);
create index if not exists material_reviews_reviewer_idx on public.material_reviews (reviewer_id);
alter table public.material_reviews enable row level security;
drop policy if exists staff_read on public.material_reviews;
create policy staff_read on public.material_reviews for select to authenticated using ((select public.is_staff()));
-- escrita só pela função review_material (sem políticas de insert/update/delete)

-- Critérios obrigatórios (fonte única, usada pela função e pela interface)
create or replace function public.review_criteria() returns text[] language sql immutable set search_path = '' as $$
  select array['enunciados','faixa_etaria','alinhamento_curricular','ortografia','diagramacao','imagens','espaco_respostas','resolvivel']
$$;

create or replace function public.review_material(
  p_material uuid, p_decision text, p_criteria jsonb default '{}'::jsonb, p_notes text default null, p_format text default null
) returns void language plpgsql security definer set search_path = '' as $$
declare
  v_role public.user_role := public.current_role_name();
  v_from public.editorial_status;
  v_version int;
  v_missing text[];
  v_to public.editorial_status;
begin
  if v_role is null or v_role not in ('reviewer','admin') then
    raise exception 'Somente a revisão pedagógica pode revisar materiais.' using errcode = '42501';
  end if;
  if p_decision not in ('approved','changes_requested') then raise exception 'Decisão inválida.'; end if;
  select status, version into v_from, v_version from public.materials where id = p_material for update;
  if v_from is null then raise exception 'Material não encontrado'; end if;

  if p_decision = 'approved' then
    select array_agg(k) into v_missing from unnest(public.review_criteria()) k
      where coalesce((p_criteria ->> k)::boolean, false) is not true;
    if v_missing is not null then
      raise exception 'Checklist incompleto: %', array_to_string(v_missing, ', ') using errcode = '22023';
    end if;
    if not exists (select 1 from public.material_files f where f.material_id = p_material and f.file_role = 'main' and f.is_current) then
      raise exception 'Envie o PDF principal antes de aprovar.';
    end if;
  elsif coalesce(length(trim(p_notes)), 0) < 5 then
    raise exception 'Descreva o que precisa ser corrigido.' using errcode = '22023';
  end if;

  if p_format is not null and p_format <> '' then
    update public.materials set activity_format = p_format where id = p_material;
  end if;

  insert into public.material_reviews (material_id, reviewer_id, decision, criteria, notes, material_version)
  values (p_material, auth.uid(), p_decision, coalesce(p_criteria, '{}'::jsonb), nullif(trim(p_notes), ''), v_version);

  v_to := case
    when p_decision = 'approved' and v_from in ('draft','in_production','awaiting_review','awaiting_fix') then 'approved'
    when p_decision = 'changes_requested' and v_from <> 'archived' then 'awaiting_fix'
    else null end;
  if v_to is not null and v_to <> v_from then
    update public.materials set status = v_to, updated_by = auth.uid() where id = p_material;
    insert into public.material_status_history (material_id, from_status, to_status, changed_by, note)
    values (p_material, v_from, v_to, auth.uid(), case when p_decision = 'approved' then 'Revisão pedagógica: checklist completo' else 'Correções: ' || trim(p_notes) end);
  end if;
end $$;
revoke execute on function public.review_material(uuid, text, jsonb, text, text) from public, anon;
grant execute on function public.review_material(uuid, text, jsonb, text, text) to authenticated;

-- Aprovação manual passa a exigir a última revisão aprovada
create or replace function public.set_material_status(p_material uuid, p_status public.editorial_status, p_note text default null, p_scheduled timestamptz default null)
returns void language plpgsql security definer set search_path = '' as $function$
declare v_role public.user_role := public.current_role_name(); v_from public.editorial_status;
begin
  if v_role is null or v_role = 'teacher' then raise exception 'Acesso negado' using errcode='42501'; end if;
  if p_status in ('approved','scheduled','published') and v_role not in ('reviewer','admin') then
    raise exception 'Somente a revisão pedagógica pode aprovar ou publicar.' using errcode='42501';
  end if;
  select status into v_from from public.materials where id = p_material for update;
  if v_from is null then raise exception 'Material não encontrado'; end if;
  if p_status = 'approved' and v_from <> 'approved' and coalesce((
       select r.decision from public.material_reviews r where r.material_id = p_material order by r.created_at desc limit 1), '') <> 'approved' then
    raise exception 'Faça a revisão pedagógica (checklist) antes de aprovar.' using errcode = '42501';
  end if;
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
    published_at = case when p_status = 'published' then coalesce(published_at, now()) when p_status = 'scheduled' then p_scheduled else published_at end,
    archived_at = case when p_status = 'archived' then now() else null end
  where id = p_material;
  insert into public.material_status_history (material_id, from_status, to_status, changed_by, note)
  values (p_material, v_from, p_status, auth.uid(), p_note);
end $function$;
