-- 014: endurecimento de segurança (auditoria 10/12). Não remove dados.

-- 1. Arquivos de material só nos buckets privados conhecidos (a rota de download usa a service role)
alter table public.material_files drop constraint if exists material_files_bucket_chk;
alter table public.material_files add constraint material_files_bucket_chk check (storage_bucket in ('materials-private','bundled'));

-- 2. Editor não troca/remove arquivo de material aprovado, agendado ou publicado (sem passar pela revisão)
create or replace function public.guard_material_files() returns trigger language plpgsql security definer set search_path = '' as $$
declare st public.editorial_status;
begin
  if auth.uid() is null or coalesce(auth.role(), '') = 'service_role' then return coalesce(new, old); end if;
  select status into st from public.materials where id = coalesce(new.material_id, old.material_id);
  if st in ('approved','scheduled','published') and coalesce(public.current_role_name()::text, '') not in ('reviewer','admin') then
    raise exception 'Material aprovado ou publicado: a troca de arquivos é feita pela revisão pedagógica.' using errcode = '42501';
  end if;
  return coalesce(new, old);
end $$;
drop trigger if exists material_files_guard on public.material_files;
create trigger material_files_guard before insert or update or delete on public.material_files
  for each row execute function public.guard_material_files();

-- 3. Editor não tira do ar (arquiva/volta para rascunho) material aprovado, agendado ou publicado
do $$
declare d text := pg_get_functiondef('public.set_material_status(uuid,public.editorial_status,text,timestamptz)'::regprocedure);
  needle text := 'if v_from is null then raise exception ''Material não encontrado''; end if;';
begin
  if position(needle in d) = 0 then raise exception 'set_material_status: trecho esperado não encontrado'; end if;
  d := replace(d, needle, needle || E'\n  if v_from in (''approved'',''scheduled'',''published'') and p_status <> v_from and v_role not in (''reviewer'',''admin'') then\n    raise exception ''Somente a revisão pedagógica altera materiais aprovados ou publicados.'' using errcode = ''42501'';\n  end if;');
  execute d;
end $$;

-- 4. Indicadores financeiros só para administradores (editor/revisor veem só os operacionais)
do $$
declare d text := pg_get_functiondef('public.admin_metrics()'::regprocedure);
begin
  if position('into j; return j;' in regexp_replace(d, '\s+', ' ', 'g')) = 0 then raise exception 'admin_metrics: trecho esperado não encontrado'; end if;
  d := regexp_replace(d, 'into j;\s*return j;', 'into j; if not public.is_admin() then j := j - ''mrr_cents'' - ''received_30d_cents''; end if; return j;');
  execute d;
end $$;

-- 5. Downloads: contagem de limite serializada por usuário (rajadas paralelas não furam o limite por hora/dia)
do $$
declare d text := pg_get_functiondef('public.register_download(uuid,text,text,text,text)'::regprocedure);
  needle text := 'select count(*) into v_hour from public.downloads';
begin
  if position(needle in d) = 0 then raise exception 'register_download: trecho esperado não encontrado'; end if;
  d := replace(d, needle, 'perform pg_advisory_xact_lock(hashtext(''download:'' || v_uid::text));' || E'\n  ' || needle);
  execute d;
end $$;

-- 6. Notificações: link só interno (evita phishing por aviso em massa)
alter table public.notifications drop constraint if exists notifications_link_internal;
alter table public.notifications add constraint notifications_link_internal check (link is null or link ~ '^/[A-Za-z0-9]');

-- 7. Chamado de suporte: e-mail vem da conta (não do formulário)
create or replace function public.support_ticket_email() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.user_id is not null then new.email := (select email from auth.users where id = new.user_id); end if;
  return new;
end $$;
drop trigger if exists support_ticket_email on public.support_tickets;
create trigger support_ticket_email before insert on public.support_tickets for each row execute function public.support_ticket_email();

-- 8. Trilha de auditoria administrativa (antes os inserts do app eram recusados pela RLS em silêncio)
create or replace function public.log_admin_action(p_action text, p_entity text default null, p_entity_id text default null, p_details jsonb default '{}'::jsonb)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_staff() then raise exception 'Acesso negado' using errcode = '42501'; end if;
  insert into public.audit_logs (actor_id, action, entity, entity_id, details)
  values (auth.uid(), left(p_action, 80), left(p_entity, 60), left(p_entity_id, 80), coalesce(p_details, '{}'::jsonb));
end $$;
revoke execute on function public.log_admin_action(text, text, text, jsonb) from public, anon;
grant execute on function public.log_admin_action(text, text, text, jsonb) to authenticated;

-- 9. Plano de teste nunca vendável (já estava inativo; remove da lista de planos de teste)
update public.plans set is_active = false, is_public = false where slug = 'teste-1-real';
update public.app_settings set value = value - 'test_plans' where key = 'billing' and value ? 'test_plans';
