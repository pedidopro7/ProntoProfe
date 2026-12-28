# Testes — registro de execução

Comandos: `npm run typecheck && npm run lint && npm test && npm run build`; E2E `BASE_URL=<url> npm run e2e` (contas `e2e.*@prontoprofe.test`); banco: `tests/db/security.sql` (rodar no SQL editor/MCP — cria/limpa dados das contas de teste).
Sandbox: Node precisa de `NODE_USE_ENV_PROXY=1 NODE_EXTRA_CA_CERTS=/root/.ccr/ca-bundle.crt`; para servidor local acrescente `NO_PROXY=localhost,127.0.0.1`.

## 28/12/2026 — landing do Planner 2027
Banco 5/5 (bloco da migration 025), unitários 34/34, typecheck e build OK, lint 0 erros, E2E local 43/43. Página conferida em 1280 e 390 px, sem rolagem lateral.

## 11/12/2026 — Fase 2 (publicação, auditoria, gratuito × assinante, cobrança)
| Suíte | Resultado | Observação |
|---|---|---|
| E2E **em produção** após publicar 0.11.0 (`dpl_BAPoVtBbZyvSEF4y3d2BFZXuNqch`, commit `4b48303`) | ✅ **40/40** | contas de teste identificadas; limpeza removeu 5 materiais E2E; nenhum dado de professor real alterado. |
| Logs pós-publicação | ✅ | Vercel: 0 erros/avisos de runtime no deploy (3 h). Postgres: 6× `uuid ""` (início/perfil sem série → corrigido) e 4× RLS em `material_status_history` (→ 019); demais são dos testes negativos. |
| Segurança do banco — novos blocos | ✅ 9/9 gratuito × assinante (018) · ✅ 8/8 auditoria do editor (019) · ✅ 6/6 cobrança expirada/estorno (020) | rodados em produção com contas de teste; dados criados são apagados no próprio bloco; config `access` restaurada. |
| Typecheck / lint / unitários / build | ✅ / 0 erros / 32/32 / ✅ | |
| E2E local (build de produção + banco real, com 018/019) | ✅ **41/41** | novo: conta gratuita vê o limite do mês, "Montar semana" e "relatórios da turma em lote" bloqueados. |

| E2E **em produção** após publicar 0.12.0 (`dpl_Ef2rdZbKXSFQVExjMZJMpCv1h7em`, commit `35ab7a5`) | ⚠️ **40/41** | falhou "compromisso pessoal no calendário": o teste navegava logo após clicar em Adicionar e cancelava o POST da server action (latência de produção). Sem erro no banco nos logs; o mesmo fluxo passou na produção anterior e localmente. Teste corrigido para esperar a resposta; reexecução em produção pendente do próximo deploy. |
| E2E **em produção** após publicar 0.13.0 (`dpl_EdqUkX6fyBtWw8RR8JxE4gSqix5Z`, commit `85e27bf`) | ✅ **42/42** | inclui o calendário corrigido, cobertura, duplicatas e diversidade. Vercel: 0 erros/avisos; Postgres: só erros esperados dos testes. |
| Simulador Mercado Pago (`billing-mp.mjs`, app local + banco real, API simulada) | ✅ **21/21** | novos: estorno da renovação desconta só um ciclo; estorno do último ciclo expira; pagamento após expirar reativa. ⚠️ a limpeza antiga do script apagou todo `webhook_events` — ver AUDITORIA → Incidente. Script corrigido. |
| E2E local (com cobertura e duplicatas) | ✅ **42/42** | |
| Matriz de cobertura (banco) | ✅ 2/2 | equipe vê o agregado; professor recebe "Acesso restrito à equipe". |

Não executado nesta fase: pagamento em sandbox do Mercado Pago (sem credenciais sandbox; MCP/docs do MP bloqueados pelo proxy — **não homologado**); teste de carga (proibido em produção; sem ambiente isolado — ver ROADMAP).

## 10/12/2026 — rodada de qualidade (branch `claude/intensivo-qualidade`)
| Suíte | Resultado | Observação |
|---|---|---|
| Typecheck | ✅ | |
| Lint | ✅ 0 erros | 1 aviso (`<img>` na fila de revisão — miniatura externa, intencional) |
| Unitários (vitest) | ✅ 32/32 | novos: `safeNext` (open redirect), `todaySP` (fuso), `deviceName` |
| Build | ✅ | |
| Segurança do banco | ✅ **68/68** | +19: revisão pedagógica (editor não aprova, checklist incompleto recusado, correções tiram do acervo, professor não lê revisões, inserção direta bloqueada), editor não troca PDF/tira do ar material publicado, link externo em aviso recusado, bucket fora da lista recusado, métricas financeiras só admin, professor não grava auditoria, e-mail do chamado vem da conta. Regressão completa após reescrita das 24 políticas RLS (012). |
| E2E local (build de produção + banco real) | ✅ **40/40** | Rodadas anteriores revelaram: (1) valor do botão não chegava à server action → uma ação por botão; (2) corrida no teste ao marcar o checklist enquanto a página re-renderizava → teste espera e confere; (3) **bug intermitente real** — clique em evento do calendário não navegava (~1 em 3, reproduzido também em produção) → links internos comuns, 5/5. Limpeza automática removeu 45 materiais "E2E" ao final. |
| Cupom (banco, migration 017) | ✅ 3/3 | checkout pendente não consome; pagamento conta 1; reativação não conta de novo. |
| Tempo de resposta (middleware com `getClaims`) | ✅ medido local | mediana por página logada: /app 1955→832 ms, atividades 1366→974, calendário 1302→833, biblioteca 1041→816 (contêiner longe do banco; em produção o ganho absoluto é menor). E2E 40/40 depois da mudança. |
| CSP (Report-Only) | ✅ 0 violações | 25 páginas: site público, professor (inclui visualizador de PDF), admin. |

## Não executado (e por quê)
- **Pagamento Mercado Pago de ponta a ponta em sandbox:** o servidor MCP do Mercado Pago não conecta nesta sessão (proxy 403) e a Vercel usa credenciais de produção; cobrança real proibida nesta rodada. Cobertos: simulador `tests/integration/billing-mp.mjs` (18/18 em 06/12) e banco (idempotência, duplicata, valor). **Não homologado nesta rodada.**
- **E-mail real (confirmação/recuperação):** depende de caixa real; último teste real em 06/12.
- **Carga/desempenho sob concorrência:** não executado; ver cenários em `ROADMAP.md` (planejamento, não medição).
- **Aparelhos físicos (PWA):** sem aparelho na sessão.

## Histórico
- 08/12: E2E produção 39/39; banco 49/49; validação do pacote 1º ano/fevereiro sem problemas.
- 06/12: simulador Mercado Pago 18/18; cadastro real com e-mail (mail.tm).
