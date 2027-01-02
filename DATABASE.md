# Banco de dados (Supabase `PRONTOPROFE`, ref `vllcgvjkzpttxypbvjhi`, sa-east-1)

Migrations (aplicadas, em ordem): `..01_core_schema`, `..02_functions_rls`, `..03_seed_base`, `..04_harden_functions`, `..05_register_download`, `..06_seed_demo_materials`, `..07_material_cover`, `20261205000008_revoke_setting_public`, `20261205000009_mercado_pago` (colunas `billing_method`/`checkout_url`, `payments.applied_at`, tabela `charges`, índices únicos de assinatura viva e de cobrança por vencimento, função `billing_apply_payment` só para service role), `20261206000010_plano_teste` (plano oculto de R$ 1,00, hoje desativado), `20261208000011_versoes_impressao` (disciplina Tecnologias para Aprendizagem; `materials.code` único, `curriculum_code`/`curriculum_source_url`/`curriculum_source_page`, `has_coloring_version`; `material_files.file_role` aceita `coloring`; `register_download` aceita `coloring`; busca inclui código e objetivo), `20261210000012_rls_desempenho` (24 políticas com `(select auth.uid())`/`(select is_admin())` — mesma regra, avaliada uma vez por consulta; 19 índices de FKs; `rls_auto_enable` sem EXECUTE para clientes), `20261210000013_revisao_pedagogica` (tabela `material_reviews`, `materials.activity_format`, funções `review_criteria()` e `review_material()`; `set_material_status` exige revisão aprovada para aprovar), `20261210000014_endurecimento_seguranca` (CHECK de bucket em `material_files`; trigger `guard_material_files`; editor não altera material aprovado/publicado; `admin_metrics` sem dados financeiros para não-admin; lock por usuário em `register_download`; links de avisos só internos; e-mail do chamado vindo da conta; `log_admin_action()`; plano de teste desativado), `20261210000015_contato_publico` (`app_settings.contact`), `20261210000016_calendario_recorrente` (`calendar_events.recurs_yearly`), `20261210000017_cupom_no_pagamento` (`subscriptions.coupon_counted_at`; trigger conta o uso do cupom quando a assinatura fica ativa, uma vez)., `20261211000018_acesso_configuravel` (`app_settings.access` + `feature_gate(feature)` + gatilhos `enforce_free_access` em planejamentos, relatórios e compromissos pessoais), `20261211000019_auditoria_editor` (editor não altera material aprovado nem PDF no Storage; arquivado só volta com nova revisão; avisos só admin; equipe suspensa perde poderes; histórico de status gravável pela equipe), `20261211000020_pagamento_expirada_estorno` (`payments.refunded_at`; `billing_apply_payment` reativa assinatura expirada paga ou abre chamado; estorno desconta um ciclo), `20261211000021_indices_escala` (índices `downloads(created_at)`, `materials(grade_id, kind, status, published_at)`, `rate_limits(window_start)`), `20261211000022_matriz_cobertura` (`coverage_matrix(school_year)` — só equipe; agrega publicados, revisados, em produção, códigos curriculares e formatos por ano × disciplina × mês), `20261211000023_duplicatas` (`material_files.content_sha256` — gravado no envio/importação, backfill `scripts/backfill-hash.mjs`; `possible_duplicates()` — só equipe: mesmo PDF principal ou mesmo título normalizado no mesmo ano e disciplina), `20261211000024_fila_sem_revisao` (`unreviewed_published(offset, limit)` — fila paginada no banco; revisado = revisão mais recente aprovada), `20261231000029_cupons` (`coupons.max_per_user`/`plan_ids`, `subscriptions.list_price_cents`; `coupon_problem()` só service role + gatilho no checkout; `end_coupon_discount()` devolve o preço normal após `duration_cycles` pagamentos), 030 a 032 (31/12/2026) e `20270101000033_auditoria` (02/01/2027).
Migration 030 (`20261231000030_texto_plano`): preparada, **não aplicada**. Troca só o item "Avaliações e jogos" na descrição do plano Professor.


## Entidades
- Configuração: `app_settings` (billing, catalog, contact, grade_change, downloads, watermark, access).
- Currículo: `networks`, `grades`, `subjects`, `grade_subjects` (flag `confirmed_by_official_doc`), `curriculum_documents`, `curriculum_versions`, `learning_objectives` (flag `verified`; 101 objetivos do 1º ano conferidos no PDF da 2ª edição, 2019; os demais ainda não cadastrados).
- Pessoas: `profiles` (role teacher/editor/reviewer/admin, `license_code`), `teacher_grades` (slot 1/2, histórico), `grade_change_requests`, `user_devices`, `consents`, `legal_documents`.
- Comercial: `plans`, `coupons`, `subscriptions`, `payments`, `webhook_events` (único por provedor+evento).
- Conteúdo: `materials` (kind, status editorial, versão, código editorial único `PP-…`, objetivo curricular e fonte oficial, busca full-text pt), `material_files` (papéis `main` colorida, `main_bw` preto e branco, `coloring` para colorir, `answer_key` guia/gabarito; versões, `is_current`), `material_objectives`, `material_status_history`.
- Uso: `downloads` (código único), `favorites`, `collections`, `collection_items`, `lesson_plans`, `reports`, `calendar_events`, `personal_events`, `notifications`, `notification_reads`, `support_tickets`, `abuse_alerts`, `audit_logs`, `rate_limits`.

## Revisão pedagógica (013)
- `material_reviews(material_id, reviewer_id, decision approved|changes_requested, criteria jsonb, notes, material_version)` — leitura só da equipe; escrita só por `review_material()`.
- `review_material(material, decision, criteria, notes, format)` — revisor/admin; aprovar exige todos os critérios de `review_criteria()` (enunciados, faixa_etaria, alinhamento_curricular, ortografia, diagramacao, imagens, espaco_respostas, resolvivel) e PDF principal; pedir correções exige descrição e move para `awaiting_fix` (tira do acervo se publicado).
- `set_material_status(..., 'approved')` recusa sem revisão aprovada mais recente. Importador/lote enviam para `awaiting_review`.
- `materials.activity_format` — formato didático (15 valores) para o painel de diversidade (blocos de 10).

## Gratuito × assinante (018)
- `app_settings.access` — editável em Admin → Configurações: `planner.free_per_month`, `planner.week_builder_free`, `reports.free_per_month`, `reports.class_batch_free`, `calendar.personal_events_free`. Limite vazio = ilimitado; 0 = só assinantes.
- `feature_gate(feature)` → `{allowed, subscriber, limit, used}` para a interface; a regra vale de fato nos gatilhos BEFORE INSERT (erro `LIMITE_GRATUITO:<recurso>`). Assinantes e equipe: sempre liberado. Mês contado no fuso de São Paulo.

## Planner 2027 (025, capas ampliadas na 026, pesquisa na 027)
- `leads_planner(capa, nome, serie_2027, turma, whatsapp, email, aceite_contato, aceite_novidades, origem, enviado_em, pesquisa_*)`: pedidos da landing `/planner2027`. Gravação só por `/api/planner` (servidor); leitura, `enviado_em` e exclusão só pelo admin.

## Oferta fundadora (028)
- `founders`: compras registradas pelo admin (leitura só admin; escrita só pelas funções). Regras em `app_settings.founders` (vagas, período, preços, `early_access`) e plano oculto `fundadora`.
- `founder_register/founder_retry/founder_cancel` (admin), `claim_founder` (professora, fim do cadastro), `founder_try_activate` (interna; também na rotina diária). Assinatura `provider='manual'`, `billing_method` nulo: não gera cobrança.
- Migration 033: a carência (`billing.grace_days`) vale desde o vencimento, mesmo antes da rotina diária; `billing_apply_payment` mantém só os anos que o plano pago permite (`billing.grades_trimmed` na auditoria) e manda para conferência pagamento de cancelada com outra viva; `anon` só tem SELECT nas tabelas.
- `has_active_subscription` respeita `current_period_start`; `apply_grades` recusa dois anos a quem tem plano de um ano (`plans.max_grades`, migration 032).

## Limite, temas, datas e painel (031)
- `app_settings.downloads.activities_per_month` (nulo = sem limite) e `teacher_limits(user_id, activities_per_month)` para exceções. `my_download_quota()` → `{limit, used, resets_on}`; `activities_per_month()` é o único número público. `register_download` recusa com `LIMITE_MENSAL` (P0003).
- Conta a atividade no mês do **primeiro** download dela; `activity_key` junta a folha comum e a `-MAI`. Equipe não tem limite.
- `materials.theme`, `materials.category` (tipo) e `materials.holiday` → `holidays(slug, name, rule, …)`; `upcoming_holidays()` usa `app_settings.holidays.days_before`.
- `admin_activity_report(dias)` e `admin_teacher_activity(professor)`: só equipe.
- Bucket público `material-previews` (só imagens com marca). `close_clean_covers()` fecha `material-covers` quando nenhuma atividade o usa mais; as capas sem marca ficam em `material-covers/limpas/<atividade>/`.

## Funções principais
`has_active_subscription`, `has_grade`, `can_download_grade` (parâmetro de usuário forçado a `auth.uid()` para clientes via `effective_user`), `material_visible`, `complete_onboarding`, `request_grade_change`, `review_grade_change` (admin), `apply_grades` (interna), `set_material_status`, `publish_due_materials` (service), `register_download`, `admin_metrics` (staff), `handle_new_user` (gatilho), `guard_profile_update` (impede alterar papel/licença/rede/séries/suspensão).

## RLS (resumo)
Catálogo curricular e planos públicos: leitura livre; escrita admin/staff. Dados pessoais (perfis, planejamentos, relatórios, favoritos, coleções, downloads, compromissos, consentimentos, dispositivos): somente o dono (+ staff leitura onde necessário). `teacher_grades`: sem escrita pelo cliente. `material_files`: só staff (caminhos nunca chegam ao professor). Assinaturas/pagamentos: leitura própria; escrita só service role. `rate_limits`: sem políticas.

## Promover um administrador
```sql
update public.profiles set role = 'admin' where id = (select id from auth.users where email = 'SEU_EMAIL');
```
