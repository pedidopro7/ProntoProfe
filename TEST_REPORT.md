> Homologação pré-lançamento de 06/12/2026 (commit `e61cf58`): ver **HOMOLOGACAO.md**.

# Relatório de testes — homologação técnica (05/12/2026)

Commit testado: ver CHANGELOG 0.7.0. URL de homologação: **https://pronto-profe-nu.vercel.app** (Production, branch `claude/prontoprofe-setup-infra-f83ze5`).

| Suíte | Onde | Resultado |
|---|---|---|
| Typecheck / Lint / Build | local | ✅ sem erros |
| Unitários (Vitest) | local | ✅ 28/28 (inclui 12 do Mercado Pago) |
| Segurança do banco (SQL simulando usuários) | Supabase real | ✅ 47/47 (inclui cobrança) |
| Mercado Pago — cartão e Pix (simulador da API do MP + navegador + Supabase real) | app local | ✅ 18/18 |
| End-to-end (Playwright) | app local + Supabase real | ✅ 38/38 |
| End-to-end (Playwright) | **https://pronto-profe-nu.vercel.app** | ✅ 38/38 (2 execuções, antes e depois da migration 008) |

## Unitários
CPF; preço com adicional de acúmulo e cupons (expirado/inativo/esgotado); formatação; carimbo do PDF (todas as páginas, metadados, sem e-mail/CPF); conciliação de eventos de pagamento; organizador de relatórios (não inventa; alerta termos clínicos); HMAC e unicidade de códigos.

## Banco (RLS e regras) — 32 asserções
Onboarding (2 anos sem acúmulo recusado; aceite obrigatório; não refazível) · professor não insere séries nem muda o próprio papel · catálogo restrito ao ano + amostras · caminhos de arquivo ocultos · download sem assinatura bloqueado · amostra liberada e registrada · série não autorizada bloqueada (manipulação de id) · favoritos não contornam restrição · funções admin negadas · não vaza assinatura de terceiros · acúmulo com 2 anos · isolamento de planejamentos/relatórios (leitura e escrita) · troca de série no meio do ano pendente, sem solicitações simultâneas, sem autoaprovação · admin aprova e acesso muda imediatamente · anônimo só vê amostras e não lê perfis.

## E2E — 26 cenários
Landing (sem scroll horizontal em 1440/820/390px, preços do banco, aviso de independência) · PWA/SEO (manifest, SW, robots, sitemap, OG) · amostras públicas · rotas protegidas · login inválido · senha fraca · dashboard com seletor de 2 anos · catálogo com filtro e busca · **download personalizado com licença no PDF** e versão P&B · favoritos/pastas/histórico · 404 para material inexistente · planejador (criar, sugestões, impressão, calendário) · relatório com **revisão obrigatória** antes da impressão · calendário (datas → materiais, compromisso) · perfil + exportação LGPD · assinatura ativa · admin bloqueado ao professor · mobile (iPhone 13) sem scroll horizontal · sem assinatura: CTA e download redirecionado · amostra baixável sem assinatura, `no-store` · assinante recebe 403 ao forçar material de outra série · checkout em homologação não simula pagamento · webhook sem token rejeitado · 15 páginas admin carregam · fluxo editorial bloqueia publicação sem PDF · histórico de séries no admin.

## Mercado Pago (tests/integration/billing-mp.mjs)
Cartão: clique duplo → 1 assinatura e 1 preapproval (R$ 39,90, mensal); retorno ao painel reaproveita o link; pendente sem acesso; webhook com assinatura inválida → 401; 1º pagamento confirmado pela API libera 1 mês; duplicado não renova; 5 notificações simultâneas (payment + authorized_payment) aplicam uma vez e gravam 1 pagamento; valor menor não libera; falha do MP no cancelamento mostra erro e não altera nada; cancelamento confirmado (PUT + GET `cancelled`) mantém acesso até o fim; cron expira depois.
Pix: clique duplo → 1 assinatura, 1 cobrança, 1 preferência só Pix; "Pagar com Pix" reabre a mesma cobrança; pagamento aprovado libera e quita; cron rodando 2x perto do vencimento gera 1 nova cobrança e 1 aviso; pagamento estende a partir do vencimento; estorno expira; nenhum evento fica sem processamento.

## Não testado (e por quê)
- Mercado Pago sandbox real (checkout com cartão/Pix de teste e notificações reais): faltam `MP_ACCESS_TOKEN`, `MP_WEBHOOK_SECRET` e `MP_ENV` na Vercel. Lógica coberta pelo simulador (18/18).
- Upload ao Storage privado e download de arquivo do bucket: faltam testes com conta editor no navegador + `SUPABASE_SERVICE_ROLE_KEY` no servidor.
- E-mails reais (confirmação/recuperação): dependem do SMTP do Supabase; fluxos de tela testados.
- Login Google: provedor não configurado.
- Instalação PWA em aparelho físico, teste de carga e Lighthouse: não executados. Nenhuma afirmação de capacidade de usuários simultâneos.
- Deploy de homologação na Vercel: projeto não localizado (ver PENDING_TASKS.md).

Contas de teste (`e2e.*@prontoprofe.test`) existem no banco de homologação; senhas apenas em `.env.test.local` (não versionado).
