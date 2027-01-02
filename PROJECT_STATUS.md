# Status do projeto — homologação técnica (05/12/2026)

## 01/01/2027 — 0.22.0, auditoria geral em nove etapas
- Migration 033 aplicada em 02/01/2027 com autorização do responsável; funções conferidas por impressão digital e contagens iguais às de antes.
- Por decisão do responsável, os itens que dependem dele (em PENDING_TASKS.md) ficam como estão por enquanto.
- Revisados: banco e acesso, pagamentos, cadastro, área do professor, painel, páginas públicas, celular e velocidade, conteúdo, operação.
- `security.sql` em Postgres local com a 033: 177 de 178 (a falha "Cobertura" depende de dados curriculares que a cópia não tem). O teste de troca de série dependia do mês em que rodava; agora não depende.
- 80 testes de unidade; 30 fluxos de toque e 9 do Início com banco simulado; telas em 360, 390 e 1440 px sem corte; 24 aberturas seguidas sem o erro #418.
- Produção: páginas públicas com conteúdo principal em até 1,1 s, sem imagem quebrada; nenhum erro na Vercel em 7 dias; 815 atividades publicadas, todas com PDF, tema e par de letra maiúscula corretos; 0 PDFs repetidos; `npm audit` sem falhas.
- O Pix real de 06/12 foi liberado 2 s após o pagamento. `webhook_events` está vazia por limpeza de testes.
- Não testado: busca de pagamentos na API real do Mercado Pago (só simulada), login real, celular físico, e2e completo, ciclo do cartão.

## 01/01/2027 — marca d'água aplicada e cópias antigas descartadas
- 810 capas em `material-previews`, nenhuma apontando para arquivo inexistente; 12 conferidas a olho.
- Fechar o bucket não limpa o CDN: cópias sem marca abriam 28 h depois. As 816 capas limpas foram movidas para `limpas/<caminho>` no mesmo bucket privado (conteúdo conferido por impressão digital) e 30 endereços antigos testados passaram a recusar.
- A função temporária `limpar-copias-capas` ficou desativada no Supabase (responde 410); pode ser excluída no painel.

## 31/12/2026 — 0.21.2, um ano por professor
- Migration 032 aplicada em 31/12/2026 com autorização do responsável.
- `security.sql` em Postgres local: 170 de 171 (a falha "Cobertura" depende de dados curriculares que a cópia não tem). Com a regra antiga, o plano de um ano ganhava o segundo ano; com a nova, é recusado.
- 30 fluxos de toque e 9 do Início com banco simulado. Erro #418 do React continua aparecendo de vez em quando na primeira abertura (pendência antiga).

## 31/12/2026 — 0.21.1, topo do Início
- Testado com banco simulado: 30 fluxos de toque, mais troca de ano mantendo a matéria e o "voltar"; telas em 360, 390, 768, 1024 e 1440 px. Não testado: login real e celular físico.

## 31/12/2026 — 0.21.0, atividades no centro
- Migrations 030 e 031 aplicadas em 31/12/2026 com autorização do responsável. Marca aplicada pelo responsável em 31/12/2026.
- Migration 031 ensaiada em Postgres local com os 630 códigos reais: 166 de 167 regras de `security.sql` passaram; a que falhou ("Cobertura") depende de dados curriculares que a cópia local não tem.
- Telas com banco simulado: 30 fluxos no tamanho de celular e todas as telas em 360, 390, 768 e 1440 px. Botão da marca d'água testado com armazenamento simulado, incluindo falha e nova tentativa.
- Não testado: login real, celular físico, e2e completo, aplicação da marca no armazenamento real.

## 31/12/2026 — 0.20.0, auditoria
- Prévias pretas: não reproduzidas. As 810 capas do armazenamento e as 5 demonstrativas foram medidas e estão claras; a página inicial publicada foi medida nos temas claro e escuro.
- Nenhum professor cadastrado está sem ano: o painel vazio era da conta da equipe.
- 813 x 633: 180 folhas são a mesma atividade em letra maiúscula, fora da lista padrão.
- Testado com banco simulado (24 fluxos) e filtros conferidos no banco real só com leitura. Não testado: login real, celular físico, e2e completo.

## 31/12/2026 — 0.19.1, busca enquanto digita
19 fluxos conferidos no navegador com banco simulado; sem teste com login real.

## 31/12/2026 — 0.19.0, design, facilidade de uso e celular
Sem mudança no banco. Conferido no navegador com banco simulado: 39 telas em 360, 390, 768 e 1440 px (sem estouro lateral nem erro) e 15 fluxos com toque real no tamanho de celular. Não testado: aparelho físico, login real e E2E completo (faltam credenciais neste ambiente).

## 31/12/2026 — cupons, desempenho e segurança
Migration 029 aplicada (16/16 regras ensaiadas no banco). Área logada conferida localmente com login simulado; E2E completo não rodou (sem as credenciais de teste neste ambiente). Compra real com cupom ainda não testada.

## 30/12/2026 — oferta fundadora
Landing `/fundadoras` e Admin → Fundadoras (migration 028 aplicada em 31/12; 20 regras ensaiadas no banco). Tela do admin sem teste em navegador com login.

## 28/12/2026 — landing do Planner 2027
`/planner2027` com pedidos salvos em `leads_planner` e lista em Admin → Planner 2027.

## 28/12/2026 — pacote geral 1º ao 5º ano
630 atividades publicadas por autorização do responsável, com revisão declarada por ele como feita fora da plataforma (sem checklist). Ver `docs/IMPORTACAO-1-AO-5-ANO-GERAL.md`.

## 11/12/2026 — Fase 2
0.11.0 publicada em produção (E2E 40/40 em produção). Em seguida: gratuito × assinante configurável (018), correções da auditoria independente (019) e de cobrança (020) — migrations aplicadas; código em 0.12.0. Detalhes: CHECKPOINT.md, AUDITORIA.md, TESTES.md.

## 10/12/2026 — rodada de qualidade (ver CHECKPOINT.md)
Branch `claude/intensivo-qualidade` (não publicada): revisão pedagógica obrigatória, endurecimento de segurança, desempenho RLS, calendário recorrente. Migrations 012–016 já aplicadas no banco de produção. Banco 68/68, unitários 32/32.

## Ambientes (verificados)
| Item | Situação |
|---|---|
| Projeto Vercel | `pedido-pro/pronto-profe` (time PedidoPro) |
| Production | branch `claude/prontoprofe-setup-infra-f83ze5` (é a branch de produção do projeto; não há deploys Preview) |
| URL da versão por assinatura | **https://pronto-profe-nu.vercel.app** (alias: `pronto-profe-pedido-pro.vercel.app`) |
| `pronto-profe.vercel.app` | **Não pertence a este projeto nem ao time PedidoPro.** Subdomínios `.vercel.app` são globais; esse nome já era de outra conta (onde aparece a versão SESI). Por isso a Vercel atribuiu `-nu`. A versão por assinatura só terá um nome “limpo” com domínio próprio. |
| Proteção | Vercel Authentication em URLs geradas; domínio do projeto é público |
| Supabase | `PRONTOPROFE` (`vllcgvjkzpttxypbvjhi`, sa-east-1), migrations 001–008 aplicadas |
| Variáveis Vercel | SUPABASE_URL/ANON/SERVICE_ROLE, SITE_URL, APP_SECRET, CRON_SECRET configuradas. `NEXT_PUBLIC_SITE_URL` estava com o placeholder `https://SEU-DOMINIO.vercel.app` → **corrigido** para a URL de homologação. Mercado Pago (06/12): `MP_ACCESS_TOKEN` (**produção**), `MP_WEBHOOK_SECRET` (webhook modo produção: Planos e assinaturas + Pagamentos) e `MP_ENV=production` configurados. Cobrança real **travada** até `billing.charge_real_payments = true`. |
| Cron | `vercel.json`: `/api/cron/publicar` diário 09:17 UTC; endpoint exige `CRON_SECRET` (401 sem ele, testado em produção). Execução agendada não observada nesta sessão. |

## Acervo — pacote 1º ano · fevereiro (08/12)
180 atividades publicadas (LP, M, C, H, G, A, EF, LI, TPA × 20), `school_year` 2027, mês 2. Cada uma: colorida, preto e branco, para colorir (1 página cada), guia do professor recortado só com o bloco da atividade, miniatura webp. Relatório completo: `docs/IMPORTACAO-1ANO-FEVEREIRO.md`. Reimportar/validar: `scripts/import-pacote.mjs` e `scripts/validar-pacote.mjs`.

## Comprovado em https://pronto-profe-nu.vercel.app (E2E 39/39 em 08/12, após o pacote do 1º ano)
Landing, PWA (manifest/SW), amostras, login, onboarding/acesso por série, acúmulo (2 anos), download personalizado, **upload real de PDF no Storage privado → revisão → publicação → download identificado pelo professor autorizado + histórico**, bloqueio de outra série (403/404), Storage privado inacessível diretamente, planejador, relatórios, calendário, busca, perfil/LGPD, admin completo, **permissões de editor** (sem aprovar/publicar, sem financeiro/planos/configurações/auditoria), professor sem acesso ao admin, webhook recusa requisição sem token.

## Comprovado localmente contra o banco real
- Mercado Pago (18/18, simulador da API): cartão recorrente e Pix por vencimento, cliques repetidos, webhooks duplicados/simultâneos, valor divergente, cancelamento confirmado na API, estorno, expiração.
- Segurança do banco (40/40), incluindo assinatura vencida, máximo de 2 anos e editor sem publicar.

## Bloqueado (depende de terceiros/credenciais) — ver PENDING_TASKS.md
Mercado Pago sandbox real (credenciais), entrega de e-mail (confirmação/recuperação) em caixa real, configuração de URLs no Supabase Auth, PWA em aparelhos físicos.
