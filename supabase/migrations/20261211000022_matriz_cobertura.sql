-- 022 — Matriz de cobertura curricular (admin). Agrega no banco (sem truncamento de 1000 linhas do PostgREST).
-- Por ano × disciplina × mês: materiais publicados, quantos têm revisão pedagógica aprovada (a mais recente),
-- quantos estão em produção/revisão, e quantos códigos curriculares distintos foram informados.
-- Não inventa habilidades: conta só os códigos gravados em materials.curriculum_code.

create or replace function public.coverage_matrix(p_school_year int default null)
returns table (
  grade_id uuid, subject_id uuid, reference_month smallint,
  published int, published_reviewed int, in_pipeline int, curriculum_codes int, formats int
)
language plpgsql stable security invoker set search_path = '' as $$
begin
  if not public.is_staff() then raise exception 'Acesso restrito à equipe.' using errcode = '42501'; end if;
  return query
  with last_review as (
    select distinct on (r.material_id) r.material_id, r.decision
    from public.material_reviews r order by r.material_id, r.created_at desc
  )
  select m.grade_id, m.subject_id, m.reference_month,
    count(*) filter (where m.status = 'published')::int,
    count(*) filter (where m.status = 'published' and lr.decision = 'approved')::int,
    count(*) filter (where m.status in ('draft','in_production','awaiting_review','awaiting_fix','approved','scheduled'))::int,
    count(distinct m.curriculum_code) filter (where m.status = 'published')::int,
    count(distinct m.activity_format) filter (where m.status = 'published')::int
  from public.materials m
  left join last_review lr on lr.material_id = m.id
  where m.grade_id is not null and m.subject_id is not null and m.reference_month is not null
    and not m.is_demo
    and (p_school_year is null or m.school_year = p_school_year)
  group by m.grade_id, m.subject_id, m.reference_month;
end $$;
revoke execute on function public.coverage_matrix(int) from public, anon;
grant execute on function public.coverage_matrix(int) to authenticated;
