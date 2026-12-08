-- Três versões de impressão (colorida, preto e branco, para colorir), código editorial
-- único por material e referência curricular oficial. Nova disciplina: Tecnologias para Aprendizagem.

-- 1) Disciplina
insert into public.subjects (slug, name, color, icon)
values ('tecnologias-aprendizagem', 'Tecnologias para Aprendizagem', '#3A6EA5', 'monitor')
on conflict (slug) do nothing;
insert into public.grade_subjects (grade_id, subject_id)
select g.id, s.id from public.grades g cross join public.subjects s
where s.slug = 'tecnologias-aprendizagem'
on conflict do nothing;

-- 2) Material: código, referência curricular e versão para colorir
alter table public.materials
  add column if not exists code text,
  add column if not exists curriculum_code text,
  add column if not exists curriculum_source_url text,
  add column if not exists curriculum_source_page int,
  add column if not exists has_coloring_version boolean not null default false;
create unique index if not exists materials_code_unique on public.materials (code) where code is not null;
alter table public.materials alter column search set expression as (
  to_tsvector('portuguese', coalesce(title,'') || ' ' || coalesce(description,'') || ' ' || coalesce(theme,'') || ' ' || coalesce(code,'') || ' ' || coalesce(curriculum_code,''))
);

-- 3) Arquivos: papel "coloring" (para colorir)
alter table public.material_files drop constraint if exists material_files_file_role_check;
alter table public.material_files add constraint material_files_file_role_check
  check (file_role in ('main','main_bw','coloring','answer_key','cover','preview'));

-- 4) Download aceita a versão para colorir (mesmas regras de acesso)
do $$
declare src text;
begin
  select pg_get_functiondef('public.register_download(uuid,text,text,text,text)'::regprocedure) into src;
  src := replace(src, $q$p_file_role not in ('main','main_bw','answer_key')$q$, $q$p_file_role not in ('main','main_bw','coloring','answer_key')$q$);
  execute src;
end $$;
revoke execute on function public.register_download(uuid, text, text, text, text) from public, anon;
grant execute on function public.register_download(uuid, text, text, text, text) to authenticated;
