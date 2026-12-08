# Banco de dados (Supabase `PRONTOPROFE`, ref `vllcgvjkzpttxypbvjhi`, sa-east-1)

Migrations (aplicadas, em ordem): `..01_core_schema`, `..02_functions_rls`, `..03_seed_base`, `..04_harden_functions`, `..05_register_download`, `..06_seed_demo_materials`, `..07_material_cover`, `20261205000008_revoke_setting_public`, `20261205000009_mercado_pago` (colunas `billing_method`/`checkout_url`, `payments.applied_at`, tabela `charges`, índices únicos de assinatura viva e de cobrança por vencimento, função `billing_apply_payment` só para service role), `20261206000010_plano_teste` (plano oculto de R$ 1,00, hoje desativado), `20261208000011_versoes_impressao` (disciplina Tecnologias para Aprendizagem; `materials.code` único, `curriculum_code`/`curriculum_source_url`/`curriculum_source_page`, `has_coloring_version`; `material_files.file_role` aceita `coloring`; `register_download` aceita `coloring`; busca inclui código e objetivo).

## Entidades
- Configuração: `app_settings` (billing, catalog, grade_change, downloads, watermark).
- Currículo: `networks`, `grades`, `subjects`, `grade_subjects` (flag `confirmed_by_official_doc`), `curriculum_documents`, `curriculum_versions`, `learning_objectives` (flag `verified`; **nenhum código pré-cadastrado**).
- Pessoas: `profiles` (role teacher/editor/reviewer/admin, `license_code`), `teacher_grades` (slot 1/2, histórico), `grade_change_requests`, `user_devices`, `consents`, `legal_documents`.
- Comercial: `plans`, `coupons`, `subscriptions`, `payments`, `webhook_events` (único por provedor+evento).
- Conteúdo: `materials` (kind, status editorial, versão, código editorial único `PP-…`, objetivo curricular e fonte oficial, busca full-text pt), `material_files` (papéis `main` colorida, `main_bw` preto e branco, `coloring` para colorir, `answer_key` guia/gabarito; versões, `is_current`), `material_objectives`, `material_status_history`.
- Uso: `downloads` (código único), `favorites`, `collections`, `collection_items`, `lesson_plans`, `reports`, `calendar_events`, `personal_events`, `notifications`, `notification_reads`, `support_tickets`, `abuse_alerts`, `audit_logs`, `rate_limits`.

## Funções principais
`has_active_subscription`, `has_grade`, `can_download_grade` (parâmetro de usuário forçado a `auth.uid()` para clientes via `effective_user`), `material_visible`, `complete_onboarding`, `request_grade_change`, `review_grade_change` (admin), `apply_grades` (interna), `set_material_status`, `publish_due_materials` (service), `register_download`, `admin_metrics` (staff), `handle_new_user` (gatilho), `guard_profile_update` (impede alterar papel/licença/rede/séries/suspensão).

## RLS (resumo)
Catálogo curricular e planos públicos: leitura livre; escrita admin/staff. Dados pessoais (perfis, planejamentos, relatórios, favoritos, coleções, downloads, compromissos, consentimentos, dispositivos): somente o dono (+ staff leitura onde necessário). `teacher_grades`: sem escrita pelo cliente. `material_files`: só staff (caminhos nunca chegam ao professor). Assinaturas/pagamentos: leitura própria; escrita só service role. `rate_limits`: sem políticas.

## Promover um administrador
```sql
update public.profiles set role = 'admin' where id = (select id from auth.users where email = 'SEU_EMAIL');
```
