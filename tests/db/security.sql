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

  -- 16. alteração de série durante o ano (nov) → pendente; 2ª solicitação bloqueada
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
  -- assinatura vencida (ativa mas período terminou) → sem download
  update public.subscriptions set current_period_end = now() - interval '1 day' where user_id = sub;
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

select n, ok, test, detail from results order by n;
