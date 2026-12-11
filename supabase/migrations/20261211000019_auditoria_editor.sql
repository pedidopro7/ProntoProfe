-- Correções da auditoria independente (11/12/2026): o papel "editor" não pode contornar a revisão pedagógica.

-- 1) Storage: editor envia arquivos novos (caminhos versionados), mas não SOBRESCREVE arquivos existentes
--    (antes podia trocar o PDF de um material publicado via upsert, sem passar pela revisão).
drop policy if exists staff_update_private on storage.objects;
create policy reviewer_update_private on storage.objects for update to authenticated
  using (bucket_id in ('materials-private', 'material-covers') and public.current_role_name() in ('reviewer', 'admin'))
  with check (bucket_id in ('materials-private', 'material-covers') and public.current_role_name() in ('reviewer', 'admin'));

-- 2) UPDATE direto em materiais aprovados/agendados/publicados só por revisor/admin
--    (antes o editor tirava do ar com update status='draft', sem histórico).
alter policy staff_update on public.materials
  using ((select public.is_staff()) and (status not in ('approved', 'scheduled', 'published') or (select public.current_role_name()) in ('reviewer', 'admin')))
  with check ((select public.is_staff()) and (status not in ('approved', 'scheduled', 'published') or (select public.current_role_name()) in ('reviewer', 'admin')));

-- 3) Material arquivado só volta ao acervo com revisão aprovada POSTERIOR aos arquivos atuais
--    (antes: arquivar → trocar arquivo → republicar sem revisão).
do $$
declare d text := pg_get_functiondef('public.set_material_status(uuid, public.editorial_status, text, timestamptz)'::regprocedure);
  anchor text := '  if p_status = ''scheduled'' and p_scheduled is null then';
begin
  if position(anchor in d) = 0 then raise exception 'set_material_status mudou; revisar migration 019'; end if;
  d := replace(d, anchor, $p$  if p_status in ('scheduled','published') and v_from = 'archived' and not exists (
       select 1 from public.material_reviews r where r.material_id = p_material and r.decision = 'approved'
         and r.created_at = (select max(r2.created_at) from public.material_reviews r2 where r2.material_id = p_material)
         and r.created_at >= coalesce((select max(f.created_at) from public.material_files f where f.material_id = p_material and f.is_current), '-infinity')) then
    raise exception 'Material arquivado precisa de nova revisão pedagógica antes de voltar ao acervo.' using errcode = '42501';
  end if;
$p$ || anchor);
  execute d;
end $$;

-- arquivos de material arquivado também ficam protegidos contra troca pelo editor
do $$
declare d text := pg_get_functiondef('public.guard_material_files()'::regprocedure);
begin
  if position('''approved'', ''scheduled'', ''published''' in d) > 0 then
    execute replace(d, '''approved'', ''scheduled'', ''published''', '''approved'', ''scheduled'', ''published'', ''archived''');
  elsif position('''approved'',''scheduled'',''published''' in d) > 0 then
    execute replace(d, '''approved'',''scheduled'',''published''', '''approved'',''scheduled'',''published'',''archived''');
  else
    raise exception 'guard_material_files mudou; revisar migration 019';
  end if;
end $$;

-- 4) Avisos para professores: só administrador (antes qualquer membro da equipe enviava a todos)
alter policy staff_write on public.notifications with check ((select public.is_admin()));
alter policy staff_delete on public.notifications using ((select public.is_admin()));

-- 5) Equipe suspensa perde os poderes de equipe
create or replace function public.is_staff() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select role in ('editor','reviewer','admin') and suspended_at is null from public.profiles where id = auth.uid()), false)
$$;
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select role = 'admin' and suspended_at is null from public.profiles where id = auth.uid()), false)
$$;

-- 6) Histórico editorial: os inserts do app eram recusados em silêncio pela RLS
create policy staff_insert on public.material_status_history for insert
  with check ((select public.is_staff()) and changed_by = (select auth.uid()));
