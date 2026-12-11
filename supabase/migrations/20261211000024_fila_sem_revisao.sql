-- 024 — Fila "publicados sem revisão" calculada no banco (antes: listas de IDs no servidor, truncadas em 1000 linhas pelo PostgREST).
-- Um material publicado conta como revisado quando a revisão MAIS RECENTE é 'approved'.
create or replace function public.unreviewed_published(p_offset int default 0, p_limit int default 10)
returns table (id uuid, total bigint)
language plpgsql stable security invoker set search_path = '' as $$
begin
  if not public.is_staff() then raise exception 'Acesso restrito à equipe.' using errcode = '42501'; end if;
  return query
  with last_review as (
    select distinct on (r.material_id) r.material_id, r.decision
    from public.material_reviews r order by r.material_id, r.created_at desc
  ), pending as (
    select m.id, m.code, m.title from public.materials m
    left join last_review lr on lr.material_id = m.id
    where m.status = 'published' and lr.decision is distinct from 'approved'
  )
  select p.id, count(*) over () from pending p
  order by p.code nulls last, p.title
  offset greatest(p_offset, 0) limit least(greatest(p_limit, 0), 100);
end $$;
revoke execute on function public.unreviewed_published(int, int) from public, anon;
grant execute on function public.unreviewed_published(int, int) to authenticated;
