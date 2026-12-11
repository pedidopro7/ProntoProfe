-- 023 — Detecção de possíveis duplicatas (estrutura pedagógica, Fase 2 §4). Aditivo.
-- * material_files.content_sha256: impressão digital do PDF (gravada no envio/importação; backfill por script).
-- * possible_duplicates(): só equipe. Lista pares para uma pessoa decidir — nada é arquivado automaticamente.
--   'mesmo_arquivo'  → mesmo PDF principal (hash idêntico) em materiais diferentes;
--   'mesmo_titulo'   → mesmo título normalizado no mesmo ano e disciplina.

alter table public.material_files add column if not exists content_sha256 text
  check (content_sha256 is null or content_sha256 ~ '^[0-9a-f]{64}$');
create index if not exists material_files_sha256_idx on public.material_files (content_sha256) where content_sha256 is not null and is_current;

create or replace function public.possible_duplicates()
returns table (reason text, material_a uuid, material_b uuid)
language plpgsql stable security invoker set search_path = '' as $$
begin
  if not public.is_staff() then raise exception 'Acesso restrito à equipe.' using errcode = '42501'; end if;
  return query
  with cur as (
    select f.material_id, f.content_sha256 from public.material_files f
    join public.materials m on m.id = f.material_id
    where f.is_current and f.file_role = 'main' and f.content_sha256 is not null and m.status <> 'archived'
  ), norm as (
    select m.id, m.grade_id, m.subject_id,
      trim(regexp_replace(lower(m.title), '[^[:alnum:]]+', ' ', 'g')) t
    from public.materials m where m.status <> 'archived'
  )
  select 'mesmo_arquivo'::text, a.material_id, b.material_id
    from cur a join cur b on a.content_sha256 = b.content_sha256 and a.material_id < b.material_id
  union
  select 'mesmo_titulo'::text, a.id, b.id
    from norm a join norm b on a.t = b.t and a.grade_id = b.grade_id and a.subject_id = b.subject_id and a.id < b.id
    where a.t <> '';
end $$;
revoke execute on function public.possible_duplicates() from public, anon;
grant execute on function public.possible_duplicates() to authenticated;
