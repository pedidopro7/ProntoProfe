-- Testes de segurança/regra de negócio executados DIRETAMENTE no banco, simulando usuários reais
-- (role authenticated/anon + JWT claims). Usa as contas de teste e2e.*@prontoprofe.test e
-- REINICIA o estado delas no início (séries, assinaturas, solicitações).
-- Uso: executar no SQL editor/MCP; o resultado é a tabela de asserções.
create or replace function pg_temp.as_user(p uuid) returns void language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', p, 'role', 'authenticated')::text, true);
end $$;
create or replace function pg_temp.as_anon() returns void language plpgsql as $$
begin
  perform set_config('role', 'anon', true);
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
end $$;
create or replace function pg_temp.as_postgres() returns void language plpgsql as $$
begin
  perform set_config('role', 'postgres', true);
  perform set_config('request.jwt.claims', '', true);
end $$;

create temp table results (n serial, test text, ok boolean, detail text);
grant all on results to authenticated, anon; grant usage on sequence results_n_seq to authenticated, anon;

do $$
declare
  free uuid := (select id from auth.users where email = 'e2e.gratuito@prontoprofe.test');
  sub uuid := (select id from auth.users where email = 'e2e.assinante@prontoprofe.test');
  adm uuid := (select id from auth.users where email = 'e2e.admin@prontoprofe.test');
  net uuid := (select id from public.networks where slug = 'sme-sp');
  g1 uuid := (select id from public.grades where code = 'EF1-1');
  g2 uuid := (select id from public.grades where code = 'EF1-2');
  g3 uuid := (select id from public.grades where code = 'EF1-3');
  g4 uuid := (select id from public.grades where code = 'EF1-4');
  docs uuid[] := (select array_agg(id) from public.legal_documents where is_current);
  m2 uuid := (select id from public.materials where slug = 'demo-dezenas-e-unidades');
  m3 uuid := (select id from public.materials where slug = 'demo-diagnostica-matematica-3');
  mfree uuid := (select id from public.materials where slug = 'demo-caca-palavras-animais');
  plan uuid := (select id from public.plans where slug = 'mensal-acumulo');
  n int; b boolean; j jsonb; msg text; req uuid; sub_plan uuid;
  procedure_ok boolean;
begin
  -- limpa estado anterior dos usuários de teste (dentro da transação)
  delete from public.teacher_grades where user_id in (free, sub);
  delete from public.grade_change_requests where user_id in (free, sub);
  delete from public.payments where user_id in (free, sub);
  delete from public.subscriptions where user_id in (free, sub);
  delete from public.lesson_plans where user_id in (free, sub);
  delete from public.reports where user_id in (free, sub);
  update public.profiles set onboarded_at = null, network_id = null, has_dual_position = false where id in (free, sub);

  -- 1. dois anos sem acúmulo → recusado
  perform pg_temp.as_user(free);
  begin perform public.complete_onboarding('Prof Teste', net, array[g2, g4], false, docs); insert into results(test, ok) values ('onboarding: 2 anos sem acúmulo é recusado', false);
  exception when others then insert into results(test, ok, detail) values ('onboarding: 2 anos sem acúmulo é recusado', true, sqlerrm); end;
  -- 2. sem aceite dos termos → recusado
  begin perform public.complete_onboarding('Prof Teste', net, array[g2], false, '{}'); insert into results(test, ok) values ('onboarding: exige aceite de termos', false);
  exception when others then insert into results(test, ok, detail) values ('onboarding: exige aceite de termos', true, sqlerrm); end;
  -- 3. onboarding válido (1 ano)
  perform public.complete_onboarding('Prof Teste', net, array[g2], false, docs);
  insert into results(test, ok) values ('onboarding: 1 ano (2º) concluído', (select count(*) from public.teacher_grades where user_id = free and active) = 1);
  -- 4. repetir onboarding → recusado (não permite trocar série por aqui)
  begin perform public.complete_onboarding('Prof Teste', net, array[g3], false, docs); insert into results(test, ok) values ('onboarding: não pode ser refeito', false);
  exception when others then insert into results(test, ok, detail) values ('onboarding: não pode ser refeito', true, sqlerrm); end;
  -- 5. inserir série diretamente → bloqueado por RLS
  begin insert into public.teacher_grades (user_id, grade_id, slot) values (free, g3, 2); insert into results(test, ok) values ('RLS: professor não insere séries diretamente', false);
  exception when others then insert into results(test, ok, detail) values ('RLS: professor não insere séries diretamente', true, sqlerrm); end;
  -- 6. promover-se a admin → bloqueado
  begin update public.profiles set role = 'admin' where id = free; insert into results(test, ok) values ('Trigger: professor não altera o próprio papel', false);
  exception when others then insert into results(test, ok, detail) values ('Trigger: professor não altera o próprio papel', true, sqlerrm); end;
  -- 7. catálogo: vê 2º ano + amostras grátis, não vê 3º
  insert into results(test, ok, detail) values ('Catálogo: vê material do 2º ano', exists (select 1 from public.materials where id = m2), null);
  insert into results(test, ok) values ('Catálogo: NÃO vê material do 3º ano', not exists (select 1 from public.materials where id = m3));
  insert into results(test, ok) values ('Catálogo: vê amostra grátis de outro ano', exists (select 1 from public.materials where id = mfree));
  -- 8. caminhos de arquivos não são expostos
  insert into results(test, ok) values ('RLS: professor não lê material_files (caminhos)', (select count(*) from public.material_files) = 0);
  -- 9. download sem assinatura → bloqueado
  begin j := public.register_download(m2, 'main'); insert into results(test, ok) values ('Download: sem assinatura é bloqueado', false);
  exception when others then insert into results(test, ok, detail) values ('Download: sem assinatura é bloqueado', sqlerrm = 'ASSINATURA_NECESSARIA', sqlerrm); end;
  -- 10. amostra grátis → permitido e registrado com código
  j := public.register_download(mfree, 'main');
  insert into results(test, ok, detail) values ('Download: amostra grátis liberada e registrada', j->>'code' like 'D-____-____' and exists (select 1 from public.downloads where code = j->>'code'), j->>'code');
  -- 11. download de série não autorizada (manipulando o id) → bloqueado
  begin j := public.register_download(m3, 'main'); insert into results(test, ok) values ('Download: série não autorizada bloqueada', false);
  exception when others then insert into results(test, ok, detail) values ('Download: série não autorizada bloqueada', true, sqlerrm); end;
  -- 12. favoritar material não autorizado → bloqueado
  begin insert into public.favorites (user_id, material_id) values (free, m3); insert into results(test, ok) values ('Favoritos: não contorna restrição de série', false);
  exception when others then insert into results(test, ok, detail) values ('Favoritos: não contorna restrição de série', true, sqlerrm); end;
  -- 13. funções administrativas → negadas
  begin perform public.admin_metrics(); insert into results(test, ok) values ('Admin: métricas negadas a professor', false);
  exception when others then insert into results(test, ok, detail) values ('Admin: métricas negadas a professor', true, sqlerrm); end;
  begin perform public.set_material_status(m2, 'archived'); insert into results(test, ok) values ('Admin: professor não altera status editorial', false);
  exception when others then insert into results(test, ok, detail) values ('Admin: professor não altera status editorial', true, sqlerrm); end;
  -- 14. não vaza assinatura de terceiros
  perform pg_temp.as_postgres();
  insert into public.subscriptions (user_id, plan_id, status, price_cents, current_period_start, current_period_end) values (sub, plan, 'active', 4990, now(), now() + interval '30 days');
  perform pg_temp.as_user(free);
  insert into results(test, ok) values ('Privacidade: has_active_subscription(outro usuário) não vaza', public.has_active_subscription(sub) = false);
  insert into results(test, ok) values ('RLS: professor não vê assinaturas de outros', (select count(*) from public.subscriptions where user_id = sub) = 0);

  -- 15. professor assinante com acúmulo (2º + 4º)
  perform pg_temp.as_user(sub);
  perform public.complete_onboarding('Prof Assinante', net, array[g2, g4], true, docs);
  insert into results(test, ok) values ('Acúmulo: dois anos autorizados', (select count(*) from public.teacher_grades where user_id = sub and active) = 2);
  j := public.register_download(m2, 'main_bw');
  insert into results(test, ok) values ('Download: assinante baixa versão P&B do seu ano', j->>'license_code' like 'PP-%');
  begin j := public.register_download(m3, 'answer_key'); insert into results(test, ok) values ('Download: assinante não baixa gabarito de série não autorizada', false);
  exception when others then insert into results(test, ok, detail) values ('Download: assinante não baixa gabarito de série não autorizada', true, sqlerrm); end;
  -- versão "para colorir" (pacote importado, 1º ano) segue a mesma regra de ano escolar
  begin j := public.register_download((select id from public.materials where code = 'PP-LP-01-02-B-01-V1'), 'coloring');
    insert into results(test, ok) values ('Download: versão para colorir de ano não autorizado bloqueada', false);
  exception when others then insert into results(test, ok, detail) values ('Download: versão para colorir de ano não autorizado bloqueada', sqlerrm <> 'Arquivo inválido.', sqlerrm); end;
  begin j := public.register_download(m2, 'cover'); insert into results(test, ok) values ('Download: papel de arquivo fora da lista é recusado', false);
  exception when others then insert into results(test, ok, detail) values ('Download: papel de arquivo fora da lista é recusado', sqlerrm = 'Arquivo inválido.', sqlerrm); end;
  insert into public.lesson_plans (user_id, plan_type, title) values (sub, 'weekly', 'Plano privado');
  insert into public.reports (user_id, report_type, title, body) values (sub, 'bimestral', 'Relatório privado', 'x');
  perform pg_temp.as_user(free);
  insert into results(test, ok) values ('Isolamento: planejamentos de outro professor invisíveis', (select count(*) from public.lesson_plans where user_id = sub) = 0);
  insert into results(test, ok) values ('Isolamento: relatórios de outro professor invisíveis', (select count(*) from public.reports where user_id = sub) = 0);
  update public.reports set body = 'hack' where user_id = sub; get diagnostics n = row_count;
  insert into results(test, ok) values ('Isolamento: não altera relatório de outro professor', n = 0);

  -- 16. alteração de série durante o ano → pendente; 2ª solicitação bloqueada
  -- (a janela livre de jan/fev sai do mês atual só neste bloco, senão o teste mudaria de resultado conforme a data)
  perform pg_temp.as_postgres();
  select value into j from public.app_settings where key = 'grade_change';
  update public.app_settings set value = value || jsonb_build_object('free_window_months', jsonb_build_array(1 + extract(month from now())::int % 12)) where key = 'grade_change';
  perform pg_temp.as_user(free);
  select id into req from public.request_grade_change(array[g3], false, 'Nova atribuição');
  insert into results(test, ok) values ('Série: troca no meio do ano fica pendente', (select status from public.grade_change_requests where id = req) = 'pending'
     and (select array_agg(grade_id) from public.teacher_grades where user_id = free and active) = array[g2]);
  begin perform public.request_grade_change(array[g4], false, 'outra'); insert into results(test, ok) values ('Série: não permite solicitações simultâneas', false);
  exception when others then insert into results(test, ok, detail) values ('Série: não permite solicitações simultâneas', true, sqlerrm); end;
  begin perform public.review_grade_change(req, true, null); insert into results(test, ok) values ('Série: professor não aprova a própria solicitação', false);
  exception when others then insert into results(test, ok, detail) values ('Série: professor não aprova a própria solicitação', true, sqlerrm); end;
  -- 17. admin aprova
  perform pg_temp.as_user(adm);
  perform public.review_grade_change(req, true, 'ok');
  insert into results(test, ok) values ('Série: admin aprova e acesso muda (2º → 3º)', (select array_agg(grade_id) from public.teacher_grades where user_id = free and active) = array[g3]);
  insert into results(test, ok) values ('Admin: métricas disponíveis', (public.admin_metrics()->>'total_users') is not null);
  insert into results(test, ok) values ('Admin: métricas financeiras para administrador', public.admin_metrics() ? 'mrr_cents');
  perform pg_temp.as_user(free);
  insert into results(test, ok) values ('Série: material do 2º deixa de ser visível após troca', not exists (select 1 from public.materials where id = m2));

  -- 18. anônimo
  perform pg_temp.as_anon();
  insert into results(test, ok) values ('Anônimo: vê somente amostras grátis', (select bool_and(is_free_sample) from public.materials) and exists (select 1 from public.materials));
  insert into results(test, ok) values ('Anônimo: não lê perfis', (select count(*) from public.profiles) = 0);

  perform pg_temp.as_postgres();
  update public.app_settings set value = j where key = 'grade_change';
end $$;

-- ===== Bloco 2: vencimento, limite de séries e papéis da equipe =====
do $$
declare
  sub uuid := (select id from auth.users where email = 'e2e.assinante@prontoprofe.test');
  ed uuid := (select id from auth.users where email = 'e2e.editor@prontoprofe.test');
  g1 uuid := (select id from public.grades where code = 'EF1-1');
  g2 uuid := (select id from public.grades where code = 'EF1-2');
  g4 uuid := (select id from public.grades where code = 'EF1-4');
  m2 uuid := (select id from public.materials where slug = 'demo-dezenas-e-unidades');
  j jsonb; mid uuid;
begin
  -- venceu há pouco e a rotina diária ainda não rodou: a carência vale desde o minuto do vencimento (033)
  update public.subscriptions set current_period_end = now() - interval '2 hours' where user_id = sub;
  perform pg_temp.as_user(sub);
  insert into results(test, ok) values ('Carência: vale antes de a rotina diária marcar o atraso', public.has_active_subscription());
  perform pg_temp.as_postgres();
  -- assinatura vencida além da carência → sem download
  update public.subscriptions set current_period_end = now() - interval '5 days' where user_id = sub;
  perform pg_temp.as_user(sub);
  begin j := public.register_download(m2, 'main'); insert into results(test, ok) values ('Vencida: assinatura com período encerrado bloqueia download', false);
  exception when others then insert into results(test, ok, detail) values ('Vencida: assinatura com período encerrado bloqueia download', sqlerrm = 'ASSINATURA_NECESSARIA', sqlerrm); end;
  perform pg_temp.as_postgres();
  update public.subscriptions set status = 'past_due', current_period_end = now() - interval '1 day' where user_id = sub;
  perform pg_temp.as_user(sub);
  insert into results(test, ok) values ('Carência: past_due dentro da carência mantém acesso', public.has_active_subscription());
  perform pg_temp.as_postgres();
  update public.subscriptions set status = 'active', current_period_end = now() + interval '30 days' where user_id = sub;
  -- três séries → recusado mesmo com acúmulo
  perform pg_temp.as_user(sub);
  begin perform public.request_grade_change(array[g1, g2, g4], true, 'três'); insert into results(test, ok) values ('Acúmulo: no máximo dois anos escolares', false);
  exception when others then insert into results(test, ok, detail) values ('Acúmulo: no máximo dois anos escolares', true, sqlerrm); end;
  -- editor: cria rascunho mas não aprova/publica (nem por RPC nem por UPDATE direto)
  perform pg_temp.as_user(ed);
  insert into public.materials (kind, network_id, grade_id, subject_id, title, slug, status)
  values ('activity', (select id from public.networks where slug='sme-sp'), g2, (select id from public.subjects where slug='matematica'), 'E2E Material rascunho', 'e2e-editor-' || gen_random_uuid(), 'draft') returning id into mid;
  insert into results(test, ok) values ('Editor: cria rascunho', mid is not null);
  begin perform public.set_material_status(mid, 'published'); insert into results(test, ok) values ('Editor: não publica via RPC', false);
  exception when others then insert into results(test, ok, detail) values ('Editor: não publica via RPC', true, sqlerrm); end;
  begin update public.materials set status = 'published' where id = mid; insert into results(test, ok) values ('Editor: não publica via UPDATE direto', false);
  exception when others then insert into results(test, ok, detail) values ('Editor: não publica via UPDATE direto', true, sqlerrm); end;
  begin perform public.review_grade_change(gen_random_uuid(), true, null); insert into results(test, ok) values ('Editor: não aprova troca de série', false);
  exception when others then insert into results(test, ok, detail) values ('Editor: não aprova troca de série', true, sqlerrm); end;
  insert into results(test, ok) values ('Editor: não lê pagamentos', (select count(*) from public.payments) = 0);
  perform pg_temp.as_postgres();
  delete from public.materials where id = mid;
end $$;

-- ===== Bloco 2b: revisão pedagógica obrigatória (migration 013) =====
do $$
declare
  sub uuid := (select id from auth.users where email = 'e2e.assinante@prontoprofe.test');
  ed uuid := (select id from auth.users where email = 'e2e.editor@prontoprofe.test');
  adm uuid := (select id from auth.users where email = 'e2e.admin@prontoprofe.test');
  g2 uuid := (select id from public.grades where code = 'EF1-2');
  full_ck jsonb := (select jsonb_object_agg(k, true) from unnest(public.review_criteria()) k);
  mid uuid; st text;
begin
  perform pg_temp.as_postgres();
  insert into public.materials (kind, network_id, grade_id, subject_id, title, slug, status, created_by)
  values ('activity', (select id from public.networks where slug='sme-sp'), g2, (select id from public.subjects where slug='matematica'), 'E2E Revisão', 'e2e-revisao-' || gen_random_uuid(), 'awaiting_review', ed) returning id into mid;
  insert into public.material_files (material_id, file_role, storage_bucket, storage_path, version, is_current) values (mid, 'main', 'materials-private', mid || '/main-teste.pdf', 1, true);

  perform pg_temp.as_user(ed);
  begin perform public.review_material(mid, 'approved', full_ck); insert into results(test, ok) values ('Revisão: editor não revisa/aprova', false);
  exception when others then insert into results(test, ok, detail) values ('Revisão: editor não revisa/aprova', true, sqlerrm); end;

  perform pg_temp.as_user(adm);
  begin perform public.set_material_status(mid, 'approved'); insert into results(test, ok) values ('Revisão: aprovar sem checklist é recusado', false);
  exception when others then insert into results(test, ok, detail) values ('Revisão: aprovar sem checklist é recusado', true, sqlerrm); end;
  begin perform public.review_material(mid, 'approved', full_ck - 'ortografia'); insert into results(test, ok) values ('Revisão: checklist incompleto é recusado', false);
  exception when others then insert into results(test, ok, detail) values ('Revisão: checklist incompleto é recusado', sqlerrm like 'Checklist incompleto%ortografia%', sqlerrm); end;
  begin perform public.review_material(mid, 'changes_requested', '{}'::jsonb, ''); insert into results(test, ok) values ('Revisão: pedir correções exige descrição', false);
  exception when others then insert into results(test, ok, detail) values ('Revisão: pedir correções exige descrição', true, sqlerrm); end;
  begin perform public.review_material(mid, 'approved', full_ck, null, 'formato_inventado'); insert into results(test, ok) values ('Revisão: formato didático inválido é recusado', false);
  exception when others then insert into results(test, ok, detail) values ('Revisão: formato didático inválido é recusado', true, sqlerrm); end;
  perform public.review_material(mid, 'approved', full_ck, null, 'ligar_relacionar');
  select status into st from public.materials where id = mid;
  insert into results(test, ok, detail) values ('Revisão: checklist completo aprova', st = 'approved', st);
  perform public.set_material_status(mid, 'published');
  select status into st from public.materials where id = mid;
  insert into results(test, ok, detail) values ('Revisão: aprovado pode ser publicado', st = 'published', st);
  perform public.review_material(mid, 'changes_requested', '{}'::jsonb, 'Enunciado da questão 2 ambíguo');
  select status into st from public.materials where id = mid;
  insert into results(test, ok, detail) values ('Revisão: pedir correções tira do acervo', st = 'awaiting_fix', st);

  perform pg_temp.as_user(sub);
  insert into results(test, ok) values ('Revisão: professor não lê revisões', (select count(*) from public.material_reviews) = 0);
  begin perform public.review_material(mid, 'approved', full_ck); insert into results(test, ok) values ('Revisão: professor não revisa', false);
  exception when others then insert into results(test, ok, detail) values ('Revisão: professor não revisa', true, sqlerrm); end;
  begin insert into public.material_reviews (material_id, reviewer_id, decision) values (mid, sub, 'approved'); insert into results(test, ok) values ('Revisão: inserção direta bloqueada', false);
  exception when others then insert into results(test, ok, detail) values ('Revisão: inserção direta bloqueada', true, sqlerrm); end;

  perform pg_temp.as_postgres();
  delete from public.materials where id = mid;
end $$;

-- ===== Bloco 2c: endurecimento (migration 014) =====
do $$
declare
  sub uuid := (select id from auth.users where email = 'e2e.assinante@prontoprofe.test');
  ed uuid := (select id from auth.users where email = 'e2e.editor@prontoprofe.test');
  g2 uuid := (select id from public.grades where code = 'EF1-2');
  mid uuid; n int;
begin
  perform pg_temp.as_postgres();
  insert into public.materials (kind, network_id, grade_id, subject_id, title, slug, status, created_by)
  values ('activity', (select id from public.networks where slug='sme-sp'), g2, (select id from public.subjects where slug='matematica'), 'E2E Publicado', 'e2e-pub-' || gen_random_uuid(), 'published', ed) returning id into mid;
  insert into public.material_files (material_id, file_role, storage_bucket, storage_path, version, is_current) values (mid, 'main', 'materials-private', mid || '/main-teste.pdf', 1, true);

  perform pg_temp.as_user(ed);
  begin insert into public.material_files (material_id, file_role, storage_bucket, storage_path, version, is_current) values (mid, 'main', 'materials-private', mid || '/main-2.pdf', 2, true);
    insert into results(test, ok) values ('Editor: não troca PDF de material publicado', false);
  exception when others then insert into results(test, ok, detail) values ('Editor: não troca PDF de material publicado', true, sqlerrm); end;
  begin perform public.set_material_status(mid, 'archived'); insert into results(test, ok) values ('Editor: não tira do ar material publicado', false);
  exception when others then insert into results(test, ok, detail) values ('Editor: não tira do ar material publicado', true, sqlerrm); end;
  begin insert into public.notifications (user_id, title, body, link) values (sub, 'Aviso', 'x', 'https://evil.example'); insert into results(test, ok) values ('Avisos: link externo recusado', false);
  exception when others then insert into results(test, ok, detail) values ('Avisos: link externo recusado', true, sqlerrm); end;
  insert into results(test, ok) values ('Editor: métricas sem dados financeiros', not (public.admin_metrics() ? 'mrr_cents'));

  perform pg_temp.as_postgres();
  begin insert into public.material_files (material_id, file_role, storage_bucket, storage_path) values (mid, 'answer_key', 'outro-bucket', 'x'); insert into results(test, ok) values ('Arquivos: bucket fora da lista recusado', false);
  exception when others then insert into results(test, ok, detail) values ('Arquivos: bucket fora da lista recusado', true, sqlerrm); end;

  perform pg_temp.as_user(sub);
  begin perform public.log_admin_action('x'); insert into results(test, ok) values ('Auditoria: professor não grava log', false);
  exception when others then insert into results(test, ok, detail) values ('Auditoria: professor não grava log', true, sqlerrm); end;
  insert into public.support_tickets (user_id, email, subject, message) values (sub, 'falso@exemplo.com', 'E2E teste', 'mensagem');
  select count(*) into n from public.support_tickets where user_id = sub and subject = 'E2E teste' and email = 'falso@exemplo.com';
  insert into results(test, ok) values ('Atendimento: e-mail do chamado vem da conta', n = 0);

  perform pg_temp.as_postgres();
  delete from public.support_tickets where user_id = sub and subject = 'E2E teste';
  delete from public.materials where id = mid;
end $$;

-- ===== Bloco 2d: auditoria independente — editor não contorna a revisão (migration 019) =====
do $$
declare
  sub uuid := (select id from auth.users where email = 'e2e.assinante@prontoprofe.test');
  ed uuid := (select id from auth.users where email = 'e2e.editor@prontoprofe.test');
  adm uuid := (select id from auth.users where email = 'e2e.admin@prontoprofe.test');
  g2 uuid := (select id from public.grades where code = 'EF1-2');
  full_ck jsonb := (select jsonb_object_agg(k, true) from unnest(public.review_criteria()) k);
  mid uuid; n int; st text; obj text;
begin
  perform pg_temp.as_postgres();
  insert into public.materials (kind, network_id, grade_id, subject_id, title, slug, status, created_by)
  values ('activity', (select id from public.networks where slug='sme-sp'), g2, (select id from public.subjects where slug='matematica'), 'E2E Auditoria', 'e2e-aud-' || gen_random_uuid(), 'published', ed) returning id into mid;
  insert into public.material_files (material_id, file_role, storage_bucket, storage_path, version, is_current, created_at) values (mid, 'main', 'materials-private', mid || '/main-teste.pdf', 1, true, now() - interval '1 hour');
  select name into obj from storage.objects where bucket_id = 'materials-private' limit 1;

  perform pg_temp.as_user(ed);
  update public.materials set status = 'draft' where id = mid; get diagnostics n = row_count;
  insert into results(test, ok, detail) values ('Editor: UPDATE direto não tira material publicado do ar', n = 0, n::text);
  update storage.objects set metadata = metadata where bucket_id = 'materials-private' and name = obj; get diagnostics n = row_count;
  insert into results(test, ok, detail) values ('Editor: não sobrescreve arquivo no Storage privado', n = 0, n::text);
  begin insert into public.notifications (user_id, title, body) values (null, 'Pague o Pix', 'x'); insert into results(test, ok) values ('Editor: não envia aviso aos professores', false);
  exception when others then insert into results(test, ok, detail) values ('Editor: não envia aviso aos professores', true, sqlerrm); end;
  insert into public.material_status_history (material_id, from_status, to_status, changed_by, note) values (mid, 'draft', 'draft', ed, 'E2E histórico');
  insert into results(test, ok) values ('Histórico editorial: equipe registra (antes era recusado em silêncio)', true);
  begin insert into public.material_status_history (material_id, to_status, changed_by) values (mid, 'draft', adm); insert into results(test, ok) values ('Histórico editorial: não registra em nome de outro', false);
  exception when others then insert into results(test, ok) values ('Histórico editorial: não registra em nome de outro', true); end;

  perform pg_temp.as_user(adm);
  perform public.set_material_status(mid, 'archived', 'E2E');
  perform pg_temp.as_postgres();
  update public.material_files set created_at = now() where material_id = mid; -- arquivo trocado depois de arquivar
  perform pg_temp.as_user(adm);
  begin perform public.set_material_status(mid, 'published'); insert into results(test, ok) values ('Revisão: arquivado não volta ao acervo sem nova revisão', false);
  exception when others then insert into results(test, ok, detail) values ('Revisão: arquivado não volta ao acervo sem nova revisão', sqlerrm like 'Material arquivado precisa%', sqlerrm); end;
  perform public.review_material(mid, 'approved', full_ck, null, 'completar');
  perform public.set_material_status(mid, 'published');
  select status into st from public.materials where id = mid;
  insert into results(test, ok, detail) values ('Revisão: com nova revisão, arquivado volta ao acervo', st = 'published', st);

  perform pg_temp.as_postgres();
  update public.profiles set suspended_at = now() where id = adm;
  perform pg_temp.as_user(adm);
  insert into results(test, ok) values ('Equipe suspensa perde poderes de administrador', not public.is_admin() and not public.is_staff());
  perform pg_temp.as_postgres();
  update public.profiles set suspended_at = null where id = adm;
  delete from public.materials where id = mid;
end $$;

-- ===== Bloco 3: cobrança (Mercado Pago) =====
do $$
declare
  free uuid := (select id from auth.users where email = 'e2e.gratuito@prontoprofe.test');
  sub uuid := (select id from auth.users where email = 'e2e.assinante@prontoprofe.test');
  plan uuid := (select id from public.plans where slug = 'mensal-acumulo');
  sid uuid; r text; prev timestamptz;
begin
  perform pg_temp.as_user(free);
  begin r := public.billing_apply_payment(gen_random_uuid(), 'x', 'approved', 1, 'pix'); insert into results(test, ok) values ('Cobrança: professor não aplica pagamento', false);
  exception when others then insert into results(test, ok, detail) values ('Cobrança: professor não aplica pagamento', true, sqlerrm); end;
  begin insert into public.charges (subscription_id, user_id, amount_cents, due_date) values (gen_random_uuid(), free, 1, current_date); insert into results(test, ok) values ('Cobrança: professor não cria cobrança', false);
  exception when others then insert into results(test, ok, detail) values ('Cobrança: professor não cria cobrança', true, sqlerrm); end;
  perform pg_temp.as_anon();
  insert into results(test, ok) values ('Anônimo: não lê cobranças', (select count(*) from public.charges) = 0);
  perform pg_temp.as_postgres();
  select id, current_period_end into sid, prev from public.subscriptions where user_id = sub and status = 'active';
  begin insert into public.subscriptions (user_id, plan_id, status, price_cents) values (sub, plan, 'pending', 4990); insert into results(test, ok) values ('Cobrança: no máximo uma assinatura viva por professor', false);
  exception when others then insert into results(test, ok, detail) values ('Cobrança: no máximo uma assinatura viva por professor', true, sqlerrm); end;
  r := public.billing_apply_payment(sid, 'sec_test_pay', 'approved', 4990, 'card');
  insert into results(test, ok, detail) values ('Cobrança: 1ª aplicação estende', r = 'applied', r);
  r := public.billing_apply_payment(sid, 'sec_test_pay', 'approved', 4990, 'card');
  insert into results(test, ok, detail) values ('Cobrança: reaplicação é duplicata', r = 'duplicate', r);
  insert into results(test, ok) values ('Cobrança: estendeu exatamente 1 mês', (select current_period_end::date from public.subscriptions where id = sid) = (prev + interval '1 month')::date);
  delete from public.payments where provider_payment_id = 'sec_test_pay';
  update public.subscriptions set current_period_end = prev where id = sid;
  delete from public.notifications where user_id = sub and title = 'Pagamento confirmado';
end $$;

-- ===== Cupom contado só quando o pagamento ativa a assinatura (migration 017) =====
do $$
declare
  cob uuid := (select id from auth.users where email = 'e2e.gratuito@prontoprofe.test'); -- sem assinatura viva após o bloco 1
  plan uuid := (select id from public.plans where slug = 'mensal-acumulo');
  cid uuid; sid uuid;
begin
  perform pg_temp.as_postgres();
  insert into public.coupons (code, percent_off, max_redemptions) values ('SEC_TEST_CUPOM', 10, 5) returning id into cid;
  insert into public.subscriptions (user_id, plan_id, coupon_id, status, price_cents) values (cob, plan, cid, 'pending', 4491) returning id into sid;
  insert into results(test, ok) values ('Cupom: checkout pendente não consome uso', (select redemptions from public.coupons where id = cid) = 0);
  update public.subscriptions set status = 'active' where id = sid;
  insert into results(test, ok) values ('Cupom: pagamento confirmado conta 1 uso', (select redemptions from public.coupons where id = cid) = 1);
  update public.subscriptions set status = 'past_due' where id = sid; update public.subscriptions set status = 'active' where id = sid;
  insert into results(test, ok) values ('Cupom: reativação não conta de novo', (select redemptions from public.coupons where id = cid) = 1);
  delete from public.subscriptions where id = sid; delete from public.coupons where id = cid;
end $$;

-- ===== Pagamento em assinatura expirada e estorno proporcional (migration 020) =====
do $$
declare
  free uuid := (select id from auth.users where email = 'e2e.gratuito@prontoprofe.test'); -- sem assinatura viva após o bloco 1
  pm uuid := (select id from public.plans where slug = 'mensal-acumulo');
  s1 uuid; s2 uuid; r text; e timestamptz; t int;
begin
  perform pg_temp.as_postgres();
  insert into public.subscriptions (user_id, plan_id, status, billing_method, price_cents, current_period_start, current_period_end)
  values (free, pm, 'expired', 'pix', 4990, now() - interval '40 days', now() - interval '5 days') returning id into s1;
  r := public.billing_apply_payment(s1, 'sec_020_a', 'approved', 4990, 'pix', now(), null);
  insert into results(test, ok, detail) values ('Cobrança: Pix pago após expirar reativa a assinatura (sem outra viva)',
    r = 'reactivated' and (select status = 'active' and current_period_end > now() + interval '27 days' from public.subscriptions where id = s1), r);
  r := public.billing_apply_payment(s1, 'sec_020_a', 'approved', 4990, 'pix', now(), null);
  insert into results(test, ok, detail) values ('Cobrança: reativação não se repete (duplicata)', r = 'duplicate', r);
  r := public.billing_apply_payment(s1, 'sec_020_a', 'refunded', 4990, 'pix', null, null);
  insert into results(test, ok, detail) values ('Cobrança: estorno do único ciclo expira a assinatura', r = 'refunded' and (select status = 'expired' from public.subscriptions where id = s1), r);
  r := public.billing_apply_payment(s1, 'sec_020_a', 'refunded', 4990, 'pix', null, null);
  insert into results(test, ok, detail) values ('Cobrança: estorno repetido é duplicata', r = 'duplicate', r);
  insert into public.subscriptions (user_id, plan_id, status, billing_method, price_cents, current_period_start, current_period_end)
  values (free, pm, 'active', 'pix', 4990, now(), now()) returning id into s2;
  r := public.billing_apply_payment(s2, 'sec_020_c1', 'approved', 4990, 'pix', now(), null);
  r := public.billing_apply_payment(s2, 'sec_020_c2', 'approved', 4990, 'pix', now(), null);
  r := public.billing_apply_payment(s2, 'sec_020_c1', 'refunded', 4990, 'pix', null, null);
  select current_period_end into e from public.subscriptions where id = s2;
  insert into results(test, ok, detail) values ('Cobrança: estorno de 1 de 2 ciclos desconta só um mês',
    (select status = 'active' from public.subscriptions where id = s2) and e between now() + interval '27 days' and now() + interval '32 days', e::text);
  select count(*) into t from public.support_tickets where user_id = free;
  r := public.billing_apply_payment(s1, 'sec_020_d', 'approved', 4990, 'pix', now(), null);
  insert into results(test, ok, detail) values ('Cobrança: pagamento em expirada com outra viva abre chamado (nunca silencioso)',
    r = 'needs_review' and (select status = 'expired' from public.subscriptions where id = s1)
    and (select count(*) from public.support_tickets where user_id = free) = t + 1, r);
  delete from public.support_tickets where user_id = free and subject = 'Pagamento recebido em assinatura encerrada';
  delete from public.notifications where user_id = free and title = 'Pagamento confirmado';
  delete from public.payments where provider_payment_id like 'sec_020_%';
  delete from public.subscriptions where id in (s1, s2);
end $$;

-- ===== Gratuito × assinante configurável (migration 018) =====
do $$
declare
  free uuid := (select id from auth.users where email = 'e2e.gratuito@prontoprofe.test');
  sub uuid := (select id from auth.users where email = 'e2e.assinante@prontoprofe.test');
  saved jsonb := (select value from public.app_settings where key = 'access');
  used int; j jsonb;
begin
  perform pg_temp.as_postgres();
  select count(*) into used from public.lesson_plans where user_id = free and created_at >= date_trunc('month', now() at time zone 'America/Sao_Paulo') at time zone 'America/Sao_Paulo';
  update public.app_settings set value = jsonb_build_object('planner', jsonb_build_object('free_per_month', used + 1, 'week_builder_free', false),
    'reports', jsonb_build_object('free_per_month', 0, 'class_batch_free', false), 'calendar', jsonb_build_object('personal_events_free', false)) where key = 'access';

  perform pg_temp.as_user(free);
  insert into public.lesson_plans (user_id, plan_type, title) values (free, 'weekly', 'E2E limite 1');
  insert into results(test, ok) values ('Acesso: gratuito cria dentro do limite mensal', true);
  begin insert into public.lesson_plans (user_id, plan_type, title) values (free, 'weekly', 'E2E limite 2'); insert into results(test, ok) values ('Acesso: gratuito barrado ao passar do limite (no banco)', false);
  exception when others then insert into results(test, ok, detail) values ('Acesso: gratuito barrado ao passar do limite (no banco)', sqlerrm = 'LIMITE_GRATUITO:planner.create', sqlerrm); end;
  begin insert into public.reports (user_id, report_type, title, body) values (free, 'bimestral', 'E2E', 'x'); insert into results(test, ok) values ('Acesso: limite 0 = só assinantes', false);
  exception when others then insert into results(test, ok, detail) values ('Acesso: limite 0 = só assinantes', sqlerrm = 'LIMITE_GRATUITO:reports.create', sqlerrm); end;
  begin insert into public.personal_events (user_id, title, starts_on) values (free, 'E2E', current_date); insert into results(test, ok) values ('Acesso: recurso desligado para gratuito', false);
  exception when others then insert into results(test, ok, detail) values ('Acesso: recurso desligado para gratuito', true, sqlerrm); end;
  j := public.feature_gate('planner.week_builder');
  insert into results(test, ok, detail) values ('Acesso: semana em 1 clique bloqueada para gratuito', (j->>'allowed')::boolean = false, j::text);
  begin j := public.feature_gate('inventado'); insert into results(test, ok) values ('Acesso: recurso desconhecido recusado', false);
  exception when others then insert into results(test, ok) values ('Acesso: recurso desconhecido recusado', true); end;

  perform pg_temp.as_user(sub);
  j := public.feature_gate('planner.week_builder');
  insert into results(test, ok, detail) values ('Acesso: assinante mantém tudo liberado', (j->>'allowed')::boolean and (j->>'subscriber')::boolean, j::text);
  insert into public.reports (user_id, report_type, title, body) values (sub, 'bimestral', 'E2E assinante', 'x');
  insert into results(test, ok) values ('Acesso: assinante cria sem limite', true);

  perform pg_temp.as_anon();
  begin j := public.feature_gate('planner.create'); insert into results(test, ok) values ('Acesso: anônimo não consulta', false);
  exception when others then insert into results(test, ok) values ('Acesso: anônimo não consulta', true); end;

  perform pg_temp.as_postgres();
  update public.app_settings set value = saved where key = 'access';
  delete from public.lesson_plans where user_id = free and title like 'E2E limite%';
  delete from public.reports where user_id = sub and title = 'E2E assinante';
end $$;

-- ===== Matriz de cobertura (migration 022) =====
do $$
declare adm uuid := (select id from auth.users where email = 'e2e.admin@prontoprofe.test');
  sub uuid := (select id from auth.users where email = 'e2e.assinante@prontoprofe.test'); n int;
begin
  perform pg_temp.as_user(adm);
  select count(*) into n from public.coverage_matrix(null);
  insert into results(test, ok, detail) values ('Cobertura: equipe vê a matriz agregada', n > 0, n || ' células');
  perform pg_temp.as_user(sub);
  begin perform * from public.coverage_matrix(null); insert into results(test, ok) values ('Cobertura: professor não acessa a matriz', false);
  exception when others then insert into results(test, ok, detail) values ('Cobertura: professor não acessa a matriz', true, sqlerrm); end;
  perform pg_temp.as_postgres();
end $$;

-- ===== Possíveis duplicatas (migration 023) =====
do $$
declare adm uuid := (select id from auth.users where email = 'e2e.admin@prontoprofe.test');
  sub uuid := (select id from auth.users where email = 'e2e.assinante@prontoprofe.test');
  m1 uuid; m2 uuid; h1 text; h2 text;
begin
  perform pg_temp.as_postgres();
  select id into m1 from public.materials where status = 'published' and code like 'PP-%' order by code limit 1;
  select id into m2 from public.materials where status = 'published' and code like 'PP-%' order by code offset 1 limit 1;
  select content_sha256 into h1 from public.material_files where material_id = m1 and file_role = 'main' and is_current;
  select content_sha256 into h2 from public.material_files where material_id = m2 and file_role = 'main' and is_current;
  update public.material_files set content_sha256 = repeat('a', 64) where material_id in (m1, m2) and file_role = 'main' and is_current;
  perform pg_temp.as_user(adm);
  insert into results(test, ok) values ('Duplicatas: mesmo PDF em dois materiais é apontado',
    exists (select 1 from public.possible_duplicates() where reason = 'mesmo_arquivo' and material_a = least(m1, m2) and material_b = greatest(m1, m2)));
  perform pg_temp.as_user(sub);
  begin perform * from public.possible_duplicates(); insert into results(test, ok) values ('Duplicatas: professor não acessa', false);
  exception when others then insert into results(test, ok, detail) values ('Duplicatas: professor não acessa', true, sqlerrm); end;
  perform pg_temp.as_postgres();
  update public.material_files set content_sha256 = h1 where material_id = m1 and file_role = 'main' and is_current;
  update public.material_files set content_sha256 = h2 where material_id = m2 and file_role = 'main' and is_current;
end $$;

-- ===== Fila "publicados sem revisão" no banco (migration 024) =====
do $$
declare adm uuid := (select id from auth.users where email = 'e2e.admin@prontoprofe.test');
  sub uuid := (select id from auth.users where email = 'e2e.assinante@prontoprofe.test'); t bigint; n int;
begin
  perform pg_temp.as_user(adm);
  select max(total), count(*) into t, n from public.unreviewed_published(0, 10);
  insert into results(test, ok, detail) values ('Revisão: fila sem revisão paginada com total no banco', n <= 10 and (t is null or t >= n), t || ' no total');
  select count(*) into n from public.unreviewed_published(0, 5000);
  insert into results(test, ok, detail) values ('Revisão: página limitada a 100 itens', n <= 100, n::text);
  perform pg_temp.as_user(sub);
  begin perform * from public.unreviewed_published(0, 1); insert into results(test, ok) values ('Revisão: professor não lista a fila', false);
  exception when others then insert into results(test, ok, detail) values ('Revisão: professor não lista a fila', true, sqlerrm); end;
  perform pg_temp.as_postgres();
end $$;

-- ===== Pedidos do Planner 2027 (migration 025) =====
do $$
declare adm uuid := (select id from auth.users where email = 'e2e.admin@prontoprofe.test');
  sub uuid := (select id from auth.users where email = 'e2e.assinante@prontoprofe.test'); lid uuid; n int;
begin
  perform pg_temp.as_postgres();
  insert into public.leads_planner (capa, nome, serie_2027, whatsapp, email, aceite_contato)
    values ('lousa', 'E2E Planner', '1º ano', '11999990000', 'e2e.planner@prontoprofe.test', true) returning id into lid;
  begin insert into public.leads_planner (capa, nome, serie_2027, whatsapp, email, aceite_contato)
      values ('lousa', 'E2E Planner', '1º ano', '11999990000', 'e2e.planner@prontoprofe.test', false);
    insert into results(test, ok) values ('Planner: sem aceite de contato não grava', false);
  exception when check_violation then insert into results(test, ok) values ('Planner: sem aceite de contato não grava', true); end;
  perform pg_temp.as_user(sub);
  select count(*) into n from public.leads_planner;
  insert into results(test, ok) values ('Planner: professor não lê pedidos', n = 0);
  begin insert into public.leads_planner (capa, nome, serie_2027, whatsapp, email, aceite_contato)
      values ('lousa', 'E2E Planner', '1º ano', '11999990000', 'e2e.planner@prontoprofe.test', true);
    insert into results(test, ok) values ('Planner: cliente não grava direto', false);
  exception when insufficient_privilege then insert into results(test, ok) values ('Planner: cliente não grava direto', true); end;
  perform pg_temp.as_user(adm);
  update public.leads_planner set enviado_em = now() where id = lid; get diagnostics n = row_count;
  insert into results(test, ok) values ('Planner: admin lê e marca como enviado', n = 1);
  perform pg_temp.as_postgres();
  insert into results(test, ok) values ('Planner: visitante sem privilégio na tabela', not has_table_privilege('anon', 'public.leads_planner', 'select,insert,update,delete'));
  delete from public.leads_planner where id = lid;
end $$;

-- ===== Oferta fundadora (migration 028) =====
-- Tudo dentro de um subbloco desfeito no fim (raise): nenhuma conta de teste fica alterada.
do $$
declare adm uuid := (select id from auth.users where email = 'e2e.admin@prontoprofe.test');
  gra uuid := (select id from auth.users where email = 'e2e.gratuito@prontoprofe.test');
  ass uuid := (select id from auth.users where email = 'e2e.assinante@prontoprofe.test');
  g uuid[]; j jsonb; fid uuid; st text; n int; b boolean; r jsonb := '[]';
begin
  begin
    perform pg_temp.as_postgres();
    update public.subscriptions set status = 'expired' where user_id = gra;
    update public.app_settings set value = value || '{"seats": 1000, "early_access": false, "starts_on": "2100-02-01", "ends_on": "2101-02-01"}' where key = 'founders';
    select array_agg(id order by position) into g from public.grades where is_active and network_id = (select network_id from public.profiles where id = gra);
    perform public.apply_grades(gra, array[g[3]], false, 'teste');

    perform pg_temp.as_user(gra);
    select count(*) into n from public.founders; r := r || jsonb_build_array(jsonb_build_array('Fundadoras: professor não lê a lista', n = 0));
    begin perform public.founder_register('X Teste', 'x@prontoprofe.test', '11999990000', 'pix', current_date - 1); b := false; exception when insufficient_privilege then b := true; end;
    r := r || jsonb_build_array(jsonb_build_array('Fundadoras: professor não registra vaga', b));
    begin perform public.founder_try_activate(gen_random_uuid()); b := false; exception when insufficient_privilege then b := true; end;
    r := r || jsonb_build_array(jsonb_build_array('Fundadoras: função interna fechada ao cliente', b));
    r := r || jsonb_build_array(jsonb_build_array('Fundadoras: sem compra, claim não libera', public.claim_founder() = 'none'));

    perform pg_temp.as_user(adm);
    j := public.founder_register('Sem Conta', 'E2E.SemConta@prontoprofe.test', '11999990000', 'card', current_date - 1);
    r := r || jsonb_build_array(jsonb_build_array('Fundadoras: sem conta fica aguardando', j->>'status' = 'no_account'));
    begin perform public.founder_register('Repetida', 'e2e.semconta@prontoprofe.test', '11999990000', 'pix', current_date - 1); b := false; exception when raise_exception then b := true; end;
    r := r || jsonb_build_array(jsonb_build_array('Fundadoras: mesmo e-mail não ocupa duas vagas', b));
    j := public.founder_register('Assinante', 'e2e.assinante@prontoprofe.test', '11999990000', 'pix', current_date - 1);
    r := r || jsonb_build_array(jsonb_build_array('Fundadoras: assinatura existente não é alterada', j->>'status' = 'has_subscription'));
    j := public.founder_register('Gratuito', 'e2e.gratuito@prontoprofe.test', '11999990000', 'pix', current_date - 1); fid := (j->>'id')::uuid;
    r := r || jsonb_build_array(jsonb_build_array('Fundadoras: conta pronta é liberada na hora', j->>'status' = 'activated'));
    r := r || jsonb_build_array(jsonb_build_array('Fundadoras: repetir a liberação não duplica', public.founder_retry(fid) = 'activated'));

    perform pg_temp.as_postgres();
    select count(*) into n from public.subscriptions where user_id = gra and status = 'active' and billing_method is null and price_cents = 19700 and provider = 'manual';
    r := r || jsonb_build_array(jsonb_build_array('Fundadoras: uma assinatura, sem cobrança automática', n = 1));
    select count(*) into n from public.payments where provider_payment_id = 'fundadora-' || fid and amount_cents = 19700;
    r := r || jsonb_build_array(jsonb_build_array('Fundadoras: pagamento entra no financeiro', n = 1));

    perform pg_temp.as_user(gra);
    r := r || jsonb_build_array(jsonb_build_array('Fundadoras: antes do início não há acesso', not public.has_active_subscription()));
    select count(*) into n from public.plans where slug = 'fundadora'; r := r || jsonb_build_array(jsonb_build_array('Fundadoras: professora vê o próprio plano', n = 1));
    perform pg_temp.as_user(ass);
    select count(*) into n from public.plans where slug = 'fundadora'; r := r || jsonb_build_array(jsonb_build_array('Fundadoras: plano oculto para os demais', n = 0));
    r := r || jsonb_build_array(jsonb_build_array('Fundadoras: assinante comum segue com acesso', public.has_active_subscription()));
    perform pg_temp.as_postgres();
    begin perform public.apply_grades(gra, array[g[1], g[2]], true, 'teste'); b := false; exception when raise_exception then b := true; end;
    r := r || jsonb_build_array(jsonb_build_array('Fundadoras: dois anos escolares são recusados', b));
    update public.app_settings set value = value || '{"early_access": true}' where key = 'founders';
    perform pg_temp.as_user(gra);
    r := r || jsonb_build_array(jsonb_build_array('Fundadoras: early_access libera antes do início', public.has_active_subscription()));
    perform pg_temp.as_postgres();
    update public.app_settings set value = value || '{"early_access": false}' where key = 'founders';
    update public.subscriptions set current_period_start = now() - interval '1 day' where user_id = gra and status = 'active';
    perform pg_temp.as_user(gra);
    r := r || jsonb_build_array(jsonb_build_array('Fundadoras: na data de início o acesso abre', public.has_active_subscription()
      and public.can_download_grade(g[3]) and not public.can_download_grade(g[4])));
    perform pg_temp.as_user(adm);
    perform public.founder_cancel(fid, 'teste de desistência');
    perform pg_temp.as_user(gra);
    r := r || jsonb_build_array(jsonb_build_array('Fundadoras: cancelamento retira o acesso', not public.has_active_subscription()));
    perform pg_temp.as_postgres();
    update public.app_settings set value = value || jsonb_build_object('seats', (select count(*) from public.founders where canceled_at is null)) where key = 'founders';
    perform pg_temp.as_user(adm);
    begin perform public.founder_register('Extra', 'e2e.extra@prontoprofe.test', '11999990000', 'pix', current_date - 1); b := false; exception when raise_exception then b := true; end;
    r := r || jsonb_build_array(jsonb_build_array('Fundadoras: limite de vagas é respeitado', b));
    raise exception 'DESFAZER' using errcode = 'P0099';
  exception when sqlstate 'P0099' then null; end;
  perform pg_temp.as_postgres();
  insert into results(test, ok) select x->>0, (x->>1)::boolean from jsonb_array_elements(r) x;
  insert into results(test, ok) values ('Fundadoras: teste não deixa registros', not exists (select 1 from public.founders where email like 'e2e.%@prontoprofe.test'));
end $$;

-- ===== Cupons: limites, uso por professor, plano e fim do desconto (migration 029) — tudo desfeito ao final =====
do $$
declare
  cob uuid := (select id from auth.users where email = 'e2e.cobranca@prontoprofe.test');
  gra uuid := (select id from auth.users where email = 'e2e.gratuito@prontoprofe.test');
  p1 uuid := (select id from public.plans where slug = 'mensal-1-ano');
  p2 uuid := (select id from public.plans where slug = 'mensal-acumulo');
  r jsonb := '[]'::jsonb; cid uuid; sid uuid; b boolean; v text; n int;
begin
  begin
    delete from public.subscriptions where user_id in (cob, gra);
    insert into public.coupons (code, percent_off, max_redemptions, duration_cycles, plan_ids) values ('SEC_TEST_C29', 50, 1, 2, array[p1]) returning id into cid;
    r := r || jsonb_build_array(jsonb_build_array('Cupom: plano fora da lista é recusado', public.coupon_problem(cid, cob, p2, 'pix') like '%plano%'));
    r := r || jsonb_build_array(jsonb_build_array('Cupom: desconto por tempo limitado só no Pix', public.coupon_problem(cid, cob, p1, 'card') like '%Pix%'));
    insert into public.subscriptions (user_id, plan_id, coupon_id, status, price_cents, list_price_cents, billing_method)
      values (cob, p1, cid, 'pending', 2495, 4990, 'pix') returning id into sid;
    begin
      insert into public.subscriptions (user_id, plan_id, coupon_id, status, price_cents, list_price_cents, billing_method) values (gra, p1, cid, 'pending', 2495, 4990, 'pix');
      b := false;
    exception when sqlstate 'PC001' then b := true; end;
    r := r || jsonb_build_array(jsonb_build_array('Cupom: última vaga reservada não é vendida duas vezes', b));
    r := r || jsonb_build_array(jsonb_build_array('Cupom: a própria reserva não bloqueia o professor', public.coupon_problem(cid, cob, p1, 'pix') is null));
    update public.subscriptions set status = 'expired' where id = sid;
    r := r || jsonb_build_array(jsonb_build_array('Cupom: checkout encerrado devolve a vaga', public.coupon_problem(cid, gra, p1, 'pix') is null));
    update public.subscriptions set status = 'pending' where id = sid;

    v := public.billing_apply_payment(sid, 'sec-c29-1', 'approved', 2495, 'pix');
    select price_cents into n from public.subscriptions where id = sid;
    r := r || jsonb_build_array(jsonb_build_array('Cupom: 1º pagamento mantém o desconto', v = 'applied' and n = 2495));
    v := public.billing_apply_payment(sid, 'sec-c29-1', 'approved', 2495, 'pix');
    select price_cents into n from public.subscriptions where id = sid;
    r := r || jsonb_build_array(jsonb_build_array('Cupom: aviso repetido não consome ciclo', v = 'duplicate' and n = 2495));
    perform public.billing_apply_payment(sid, 'sec-c29-2', 'approved', 2495, 'pix');
    select price_cents into n from public.subscriptions where id = sid;
    r := r || jsonb_build_array(jsonb_build_array('Cupom: após os ciclos, volta ao preço normal', n = 4990));
    select count(*) into n from public.notifications where user_id = cob and title = 'Seu desconto terminou' and body like '%49,90%';
    r := r || jsonb_build_array(jsonb_build_array('Cupom: professor é avisado do novo valor', n = 1));
    select redemptions into n from public.coupons where id = cid;
    r := r || jsonb_build_array(jsonb_build_array('Cupom: uma assinatura conta um uso', n = 1));

    update public.coupons set max_redemptions = 10 where id = cid;
    r := r || jsonb_build_array(jsonb_build_array('Cupom: professor não usa de novo', public.coupon_problem(cid, cob, p1, 'pix') like 'Você já usou%'));
    r := r || jsonb_build_array(jsonb_build_array('Cupom: outro professor ainda pode usar', public.coupon_problem(cid, gra, p1, 'pix') is null));
    update public.coupons set valid_until = now() - interval '1 minute' where id = cid;
    r := r || jsonb_build_array(jsonb_build_array('Cupom: vencido é recusado', public.coupon_problem(cid, gra, p1, 'pix') is not null));
    begin insert into public.coupons (code, percent_off, amount_off_cents) values ('SEC_TEST_C29B', 10, 100); b := false; exception when check_violation then b := true; end;
    r := r || jsonb_build_array(jsonb_build_array('Cupom: % e R$ juntos são recusados', b));

    perform pg_temp.as_user(gra);
    begin perform public.coupon_problem(cid, gra, p1, 'pix'); b := false; exception when insufficient_privilege then b := true; end;
    r := r || jsonb_build_array(jsonb_build_array('Cupom: função interna fechada ao cliente', b));
    raise exception 'DESFAZER' using errcode = 'P0099';
  exception when sqlstate 'P0099' then null; end;
  perform pg_temp.as_postgres();
  insert into results(test, ok) select x->>0, (x->>1)::boolean from jsonb_array_elements(r) x;
  insert into results(test, ok) values ('Cupom: teste não deixa registros', not exists (select 1 from public.coupons where code like 'SEC_TEST_C29%'));
end $$;

-- ===== Limite mensal de atividades, datas, painel e prévias (migration 031) — tudo desfeito ao final =====
do $$
declare
  adm uuid := (select id from auth.users where email = 'e2e.admin@prontoprofe.test');
  u uuid := (select id from auth.users where email = 'e2e.gratuito@prontoprofe.test');
  net uuid := (select id from public.networks where slug = 'sme-sp');
  g1 uuid := (select id from public.grades where code = 'EF1-1');
  sj uuid := (select id from public.subjects where slug = 'matematica');
  ids uuid[]; mai uuid; r jsonb := '[]'; j jsonb; b boolean; n int; i int;
begin
  begin
    perform pg_temp.as_postgres();
    delete from public.downloads where user_id = u;
    delete from public.teacher_limits where user_id = u;
    update public.app_settings set value = value || '{"activities_per_month":3,"per_hour":40,"per_day":150}' where key = 'downloads';
    -- 5 atividades grátis de teste + a versão em maiúscula da primeira
    for i in 1..6 loop
      insert into public.materials (network_id, grade_id, subject_id, kind, title, slug, code, status, is_free_sample, published_at)
        values (net, g1, sj, 'activity', 'Teste 031', 'sec-031-' || i, case i when 6 then 'SEC-031-1-MAI' else 'SEC-031-' || i end, 'published', true, now()) returning id into mai;
      insert into public.material_files (material_id, file_role, storage_bucket, storage_path)
        select mai, x, 'bundled', 'x.pdf' from unnest(array['main','main_bw','coloring','answer_key']) x;
      ids := ids || mai;
    end loop;

    perform pg_temp.as_user(u);
    foreach i in array array[1,2,3] loop perform public.register_download(ids[i], 'main'); end loop;
    j := public.my_download_quota();
    r := r || jsonb_build_array(jsonb_build_array('Limite: 3 atividades diferentes contam 3', (j->>'used')::int = 3 and (j->>'limit')::int = 3));
    begin perform public.register_download(ids[4], 'main'); b := false; exception when others then b := sqlerrm = 'LIMITE_MENSAL' and sqlstate = 'P0003'; end;
    r := r || jsonb_build_array(jsonb_build_array('Limite: a 4ª atividade diferente é recusada', b));
    begin
      perform public.register_download(ids[1], 'main'); perform public.register_download(ids[1], 'main_bw');
      perform public.register_download(ids[1], 'coloring'); perform public.register_download(ids[1], 'answer_key');
      perform public.register_download(ids[6], 'main'); b := (public.my_download_quota()->>'used')::int = 3;
    exception when others then b := false; end;
    r := r || jsonb_build_array(jsonb_build_array('Limite: repetir, P&B, colorir, guia e MAIÚSCULA não contam', b));

    perform pg_temp.as_postgres();
    update public.downloads set created_at = created_at - interval '40 days' where user_id = u and material_id = ids[2];
    perform pg_temp.as_user(u);
    begin perform public.register_download(ids[4], 'main'); b := true; exception when others then b := false; end;
    r := r || jsonb_build_array(jsonb_build_array('Limite: atividade de outro mês não ocupa a cota deste', b));
    begin perform public.register_download(ids[2], 'main'); b := (public.my_download_quota()->>'used')::int = 3; exception when others then b := false; end;
    r := r || jsonb_build_array(jsonb_build_array('Limite: baixar de novo o que é de outro mês continua livre', b));

    perform pg_temp.as_anon();
    begin b := public.activities_per_month() = 3; exception when others then b := false; end;
    r := r || jsonb_build_array(jsonb_build_array('Limite: o site público lê só o número do plano', b));
    begin perform public.my_download_quota(); b := false; exception when others then b := true; end;
    r := r || jsonb_build_array(jsonb_build_array('Limite: visitante não consulta a cota de ninguém', b));
    perform pg_temp.as_user(u);
    begin insert into public.teacher_limits (user_id, activities_per_month) values (u, 999); b := false; exception when others then b := true; end;
    r := r || jsonb_build_array(jsonb_build_array('Limite: professor não muda o próprio limite', b));
    begin perform public.downloads_used(adm); b := false; exception when insufficient_privilege then b := true; end;
    r := r || jsonb_build_array(jsonb_build_array('Limite: professor não consulta o uso de outra pessoa', b));
    begin perform public.admin_activity_report(30); b := false; exception when insufficient_privilege then b := true; end;
    begin perform public.admin_teacher_activity(adm); b := false; exception when insufficient_privilege then b := b; end;
    r := r || jsonb_build_array(jsonb_build_array('Painel: professor não vê o relatório de downloads', b));
    begin insert into public.holidays (slug, name, rule, month, day) values ('sec-x', 'x', 'fixa', 1, 1); b := false; exception when others then b := true; end;
    r := r || jsonb_build_array(jsonb_build_array('Datas: professor não cadastra', b));
    begin insert into storage.objects (bucket_id, name) values ('material-previews', 'sec/x.webp'); b := false; exception when others then b := true; end;
    r := r || jsonb_build_array(jsonb_build_array('Prévias: professor não grava imagens', b));

    begin perform public.close_clean_covers(); b := false; exception when insufficient_privilege then b := true; end;
    r := r || jsonb_build_array(jsonb_build_array('Prévias: professor não executa a etapa final', b));
    perform pg_temp.as_postgres();
    update public.materials set cover_url = 'https://x/material-covers/a.webp' where id = ids[1];
    perform pg_temp.as_user(adm);
    n := public.close_clean_covers();
    r := r || jsonb_build_array(jsonb_build_array('Prévias: não fecha as capas enquanto houver folha sem marca', n >= 1 and exists (select 1 from public.materials where id = ids[1] and cover_url like '%/material-covers/%')));
    perform pg_temp.as_user(adm);
    insert into public.teacher_limits (user_id, activities_per_month) values (u, 5);
    perform pg_temp.as_user(u);
    begin perform public.register_download(ids[5], 'main'); b := (public.my_download_quota()->>'limit')::int = 5; exception when others then b := false; end;
    r := r || jsonb_build_array(jsonb_build_array('Limite: exceção dada pelo admin vale na hora', b));
    perform pg_temp.as_user(adm);
    update public.teacher_limits set activities_per_month = null where user_id = u;
    r := r || jsonb_build_array(jsonb_build_array('Limite: exceção vazia = sem limite', (public.admin_teacher_activity(u)->'limit') = 'null'::jsonb));
    r := r || jsonb_build_array(jsonb_build_array('Limite: equipe não tem limite', (public.my_download_quota()->'limit') = 'null'::jsonb));

    select x into j from jsonb_array_elements(public.admin_activity_report(90)->'teachers') x where x->>'id' = u::text;
    r := r || jsonb_build_array(jsonb_build_array('Painel: conta atividades diferentes, não arquivos', (j->>'total')::int = 5 and (j->>'month')::int = 5 and j->>'top_subject' = 'Matemática'));
    j := public.admin_teacher_activity(u);
    r := r || jsonb_build_array(jsonb_build_array('Painel: 12 semanas e 12 meses por professor', jsonb_array_length(j->'weeks') = 12 and jsonb_array_length(j->'months') = 12 and (j->'months'->11->>'n')::int = 5));

    r := r || jsonb_build_array(jsonb_build_array('Datas: Páscoa de 2025 a 2028', public.easter(2025) = '2025-04-20' and public.easter(2026) = '2026-04-05' and public.easter(2027) = '2027-03-28' and public.easter(2028) = '2028-04-16'));
    select count(*) into n from public.upcoming_holidays('2027-03-02') where slug = 'pascoa';
    r := r || jsonb_build_array(jsonb_build_array('Datas: Páscoa não aparece 26 dias antes', n = 0));
    select days_left into n from public.upcoming_holidays('2027-03-03') where slug = 'pascoa';
    r := r || jsonb_build_array(jsonb_build_array('Datas: Páscoa aparece 25 dias antes', n = 25));
    select days_left into n from public.upcoming_holidays('2026-12-31') where slug = 'aniversario-sao-paulo';
    r := r || jsonb_build_array(jsonb_build_array('Datas: a contagem atravessa a virada do ano', n = 25));
    raise exception 'DESFAZER' using errcode = 'P0099';
  exception when sqlstate 'P0099' then null; end;
  perform pg_temp.as_postgres();
  insert into results(test, ok) select x->>0, (x->>1)::boolean from jsonb_array_elements(r) x;
  insert into results(test, ok) values ('Limite: teste não deixa registros', not exists (select 1 from public.materials where code like 'SEC-031%'));
end $$;

-- ===== Anos do plano (migration 032): dois anos só com plano de dois anos — tudo desfeito ao final =====
do $$
declare
  u uuid := (select id from auth.users where email = 'e2e.gratuito@prontoprofe.test');
  g uuid[]; r jsonb := '[]'::jsonb; b boolean; n int;
begin
  begin
    select array_agg(id order by position) into g from public.grades where position <= 3 and network_id = (select network_id from public.profiles where id = u);
    delete from public.subscriptions where user_id = u;
    delete from public.grade_change_requests where user_id = u;
    perform public.apply_grades(u, array[g[1]], false, 'teste');
    update public.app_settings set value = value || jsonb_build_object('free_window_months', jsonb_build_array(extract(month from now())::int)) where key = 'grade_change';
    insert into public.subscriptions (user_id, plan_id, status, price_cents, list_price_cents, current_period_start, current_period_end)
      select u, id, 'active', price_cents, price_cents, now() - interval '1 day', now() + interval '20 days' from public.plans where slug = 'mensal-1-ano';

    perform pg_temp.as_user(u);
    begin perform public.request_grade_change(array[g[1], g[2]], true, 'teste'); b := false; exception when raise_exception then b := sqlerrm like 'Seu plano dá acesso a um ano%'; end;
    r := r || jsonb_build_array(jsonb_build_array('Anos: plano de um ano não ganha o segundo pelo perfil', b));
    select count(*) into n from public.materials where status = 'published' and not is_free_sample and grade_id <> g[1];
    r := r || jsonb_build_array(jsonb_build_array('Anos: professor não lê atividades de outro ano', n = 0));

    perform pg_temp.as_postgres();
    select count(*) into n from public.teacher_grades where user_id = u and active;
    r := r || jsonb_build_array(jsonb_build_array('Anos: a recusa mantém o ano atual', n = 1));
    update public.subscriptions set plan_id = (select id from public.plans where slug = 'mensal-acumulo') where user_id = u;
    perform pg_temp.as_user(u);
    perform public.request_grade_change(array[g[1], g[2]], true, 'teste');
    perform pg_temp.as_postgres();
    select count(*) into n from public.teacher_grades where user_id = u and active;
    r := r || jsonb_build_array(jsonb_build_array('Anos: plano de acúmulo libera dois', n = 2));
    raise exception 'DESFAZER' using errcode = 'P0099';
  exception when sqlstate 'P0099' then null; end;
  perform pg_temp.as_postgres();
  insert into results(test, ok) select x->>0, (x->>1)::boolean from jsonb_array_elements(r) x;
end $$;

-- ===== Auditoria (migration 033): plano pago define os anos; pagamento de cancelada; permissões — tudo desfeito =====
do $$
declare
  u uuid := (select id from auth.users where email = 'e2e.gratuito@prontoprofe.test');
  g uuid[]; r jsonb := '[]'::jsonb; t text; n int; k int; sid uuid; old uuid;
begin
  begin
    select array_agg(id order by position) into g from public.grades where position <= 2 and network_id = (select network_id from public.profiles where id = u);
    delete from public.subscriptions where user_id = u;
    perform public.apply_grades(u, array[g[1]], false, 'teste');
    insert into public.subscriptions (user_id, plan_id, status, billing_method, price_cents, list_price_cents)
      select u, id, 'pending', 'pix', price_cents, price_cents from public.plans where slug = 'mensal-1-ano' returning id into sid;
    perform public.apply_grades(u, g, true, 'teste'); -- marcou a segunda série com o Pix ainda em aberto
    t := public.billing_apply_payment(sid, 'sec_033_a', 'approved', 3990, 'pix', now(), null);
    select count(*), count(*) filter (where grade_id = g[1]) into n, k from public.teacher_grades where user_id = u and active;
    r := r || jsonb_build_array(jsonb_build_array('Anos: plano de um ano pago com duas séries marcadas libera só a primeira', t = 'applied' and n = 1 and k = 1));

    delete from public.subscriptions where user_id = u;
    perform public.apply_grades(u, g, true, 'teste');
    insert into public.subscriptions (user_id, plan_id, status, billing_method, price_cents, list_price_cents)
      select u, id, 'pending', 'pix', price_cents, price_cents from public.plans where slug = 'mensal-acumulo' returning id into sid;
    t := public.billing_apply_payment(sid, 'sec_033_b', 'approved', 4990, 'pix', now(), null);
    select count(*) into n from public.teacher_grades where user_id = u and active;
    r := r || jsonb_build_array(jsonb_build_array('Anos: plano de acúmulo pago mantém as duas séries', t = 'applied' and n = 2));

    insert into public.subscriptions (user_id, plan_id, status, billing_method, price_cents, list_price_cents, current_period_end)
      select u, id, 'canceled', 'pix', price_cents, price_cents, now() + interval '3 days' from public.plans where slug = 'mensal-1-ano' returning id into old;
    t := public.billing_apply_payment(old, 'sec_033_c', 'approved', 3990, 'pix', now(), null);
    select count(*) into n from public.teacher_grades where user_id = u and active;
    r := r || jsonb_build_array(jsonb_build_array('Cobrança: pagamento de cancelada com outra viva vira chamado e não mexe nas séries', t = 'needs_review' and n = 2));
    raise exception 'DESFAZER' using errcode = 'P0099';
  exception when sqlstate 'P0099' then null; end;
  perform pg_temp.as_postgres();
  insert into results(test, ok) select x->>0, (x->>1)::boolean from jsonb_array_elements(r) x;

  select count(*) into n from information_schema.role_table_grants where table_schema = 'public' and grantee = 'anon' and privilege_type <> 'SELECT';
  insert into results(test, ok, detail) values ('Permissões: visitante só tem leitura nas tabelas', n = 0, n::text);
  select count(*) into n from information_schema.role_table_grants where table_schema = 'public' and grantee = 'authenticated' and privilege_type in ('TRUNCATE', 'TRIGGER', 'REFERENCES');
  insert into results(test, ok, detail) values ('Permissões: conta logada não esvazia tabelas', n = 0, n::text);
  insert into results(test, ok) values ('Permissões: funções de gatilho não são chamáveis', not has_function_privilege('authenticated', 'public.guard_material_files()', 'execute')
    and not has_function_privilege('anon', 'public.support_ticket_email()', 'execute'));
end $$;

select n, ok, test, detail from results order by n;
