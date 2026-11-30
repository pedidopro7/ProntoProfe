# CLAUDE.md — instruções para o Claude Code (idênticas a AGENTS.md)

1. Leia PRD.md, ARCHITECTURE.md, DATABASE.md e PROJECT_STATUS.md antes de alterar algo.
2. **Autorização sempre no banco/servidor.** Nunca confie em checagens só da UI. Nova regra de acesso = função SQL + teste em `tests/db/security.sql`.
3. Nunca exponha a chave de serviço; nunca use `NEXT_PUBLIC_` para segredos; `createAdminClient` só após validar o usuário.
4. Mudanças de schema: nova migration numerada em `supabase/migrations` (nunca editar migrations aplicadas) + atualizar DATABASE.md.
5. Preços, limites e regras comerciais vivem em `plans`, `coupons`, `app_settings` — não no código.
6. Não inventar códigos/habilidades curriculares, depoimentos, números ou vínculo oficial com a Prefeitura.
7. Não apresentar o produto como “IA”. Dados de crianças: minimizar; nada sai da plataforma.
8. Antes de commit: `npm run typecheck && npm run lint && npm test && npm run build`; rode `npm run e2e` em fluxos afetados.
9. Atualize PROJECT_STATUS.md, CHANGELOG.md e PENDING_TASKS.md ao concluir etapas. Commits pequenos e descritivos.
10. Pergunta-guia: isso economiza tempo do professor?

Ambiente sandbox: o Node precisa de `NODE_USE_ENV_PROXY=1 NODE_EXTRA_CA_CERTS=/root/.ccr/ca-bundle.crt` para acessar o Supabase.
