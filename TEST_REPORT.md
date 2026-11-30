# Relatório de testes — 30/11/2026

Todos executados nesta sessão, contra o Supabase real (`PRONTOPROFE`) e o build de produção local (`next build && next start`).

| Suíte | Comando | Resultado |
|---|---|---|
| Typecheck | `npm run typecheck` | ✅ sem erros |
| Lint | `npm run lint` | ✅ sem erros |
| Build de produção | `npm run build` | ✅ 60 rotas |
| Unitários (Vitest) | `npm test` | ✅ 16/16 |
| Segurança do banco (SQL simulando usuários) | `tests/db/security.sql` | ✅ 32/32 |
| End-to-end (Playwright, navegador real) | `npm run e2e` | ✅ 26/26 |

## Unitários
CPF; preço com adicional de acúmulo e cupons (expirado/inativo/esgotado); formatação; carimbo do PDF (todas as páginas, metadados, sem e-mail/CPF); conciliação de eventos de pagamento; organizador de relatórios (não inventa; alerta termos clínicos); HMAC e unicidade de códigos.

## Banco (RLS e regras) — 32 asserções
Onboarding (2 anos sem acúmulo recusado; aceite obrigatório; não refazível) · professor não insere séries nem muda o próprio papel · catálogo restrito ao ano + amostras · caminhos de arquivo ocultos · download sem assinatura bloqueado · amostra liberada e registrada · série não autorizada bloqueada (manipulação de id) · favoritos não contornam restrição · funções admin negadas · não vaza assinatura de terceiros · acúmulo com 2 anos · isolamento de planejamentos/relatórios (leitura e escrita) · troca de série no meio do ano pendente, sem solicitações simultâneas, sem autoaprovação · admin aprova e acesso muda imediatamente · anônimo só vê amostras e não lê perfis.

## E2E — 26 cenários
Landing (sem scroll horizontal em 1440/820/390px, preços do banco, aviso de independência) · PWA/SEO (manifest, SW, robots, sitemap, OG) · amostras públicas · rotas protegidas · login inválido · senha fraca · dashboard com seletor de 2 anos · catálogo com filtro e busca · **download personalizado com licença no PDF** e versão P&B · favoritos/pastas/histórico · 404 para material inexistente · planejador (criar, sugestões, impressão, calendário) · relatório com **revisão obrigatória** antes da impressão · calendário (datas → materiais, compromisso) · perfil + exportação LGPD · assinatura ativa · admin bloqueado ao professor · mobile (iPhone 13) sem scroll horizontal · sem assinatura: CTA e download redirecionado · amostra baixável sem assinatura, `no-store` · assinante recebe 403 ao forçar material de outra série · checkout em homologação não simula pagamento · webhook sem token rejeitado · 15 páginas admin carregam · fluxo editorial bloqueia publicação sem PDF · histórico de séries no admin.

## Não testado (e por quê)
- Pagamento real/sandbox e webhook com evento real: faltam `ASAAS_API_KEY`/`ASAAS_WEBHOOK_TOKEN` (lógica de conciliação coberta por unitários).
- Upload ao Storage privado e download de arquivo do bucket: faltam testes com conta editor no navegador + `SUPABASE_SERVICE_ROLE_KEY` no servidor.
- E-mails reais (confirmação/recuperação): dependem do SMTP do Supabase; fluxos de tela testados.
- Login Google: provedor não configurado.
- Instalação PWA em aparelho físico, teste de carga e Lighthouse: não executados. Nenhuma afirmação de capacidade de usuários simultâneos.
- Deploy de homologação na Vercel: projeto não localizado (ver PENDING_TASKS.md).

Contas de teste (`e2e.*@prontoprofe.test`) existem no banco de homologação; senhas apenas em `.env.test.local` (não versionado).
