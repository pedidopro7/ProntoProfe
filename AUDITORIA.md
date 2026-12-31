# Auditoria técnica — 10/12/2026

Escopo: repositório, banco (Supabase `vllcgvjkzpttxypbvjhi`), integrações, segurança, UX em produção, desempenho.
Método: Supabase Advisors (segurança/desempenho), leitura de código (rotas, server actions, migrations), `npm audit`,
navegação real em produção com Playwright (desktop 1366 e celular 390, contas assinante e gratuita).

Legenda: **P0** impede lançamento/risco grave · **P1** prejudica vendas/segurança/uso · **P2** experiência/retenção/desempenho · **P3** complementar.
Status: ✅ corrigido nesta rodada · ⏳ pendente · 👤 depende do responsável.

## Conteúdo e produto
| # | P | Problema | Status |
|---|---|---|---|
| C1 | P0 | Acervo do 2º ao 5º ano só tem material demonstrativo (2º/4º: 2 atividades; 0 avaliações, 0 jogos). Assinante paga e não encontra conteúdo. | 👤 conteúdo é do responsável. Recomendação: não vender planos desses anos até haver acervo, ou vender só o 1º ano. |
| C2 | P0 | Nenhuma revisão pedagógica obrigatória: importador, envio rápido e lote publicavam direto. | ✅ migration 013 + `/admin/revisao` (checklist de 8 critérios, formato didático, diversidade por bloco de 10). |
| C3 | P1 | 180 atividades do 1º ano foram publicadas sem revisão registrada. | ⏳ aparecem em Revisão → "Publicados sem revisão" para revisão retroativa (não foram despublicadas). 👤 revisar. |
| C4 | P1 | Início prometia "Os materiais de Dezembro estão prontos" sem haver materiais do mês. | ✅ texto calculado pelo acervo real. |
| C5 | P0 | Calendário dizia ter feriados/datas, mas só existiam em 2027 (ano corrente vazio). | ✅ migration 016 (`recurs_yearly`), datas de dia fixo projetadas em qualquer ano. |
| C6 | P1 | /contato com texto provisório ("serão publicados antes do lançamento"). | ✅ canais vêm de `app_settings.contact` (Admin → Configurações). 👤 preencher e-mail/WhatsApp. |
| C7 | P1 | Planos anunciam "Planejador, relatórios e calendário" como benefício pago, mas a conta gratuita usa tudo. | 👤 decisão comercial: liberar como "ferramentas grátis" (gancho de aquisição) ou bloquear no servidor. |
| C8 | P1 | Landing mostra materiais demonstrativos como se fossem o acervo. | ⏳ trocar por atividades reais do 1º ano após revisão. |

## Segurança
| # | P | Problema | Status |
|---|---|---|---|
| S1 | P1 | `startCheckout` aceitava plano oculto (ex.: R$ 1) se ativo. Em produção o plano já estava inativo. | ✅ exige `is_public` (ou lista de teste); plano de teste desativado e lista removida (014). |
| S2 | P2 | Trilha de auditoria administrativa nunca gravava (RLS recusava em silêncio). | ✅ `log_admin_action` (014) + erros registrados. |
| S3 | P2 | Ações do admin só checavam login (dependiam só da RLS); editor podia enviar avisos com link externo, responder chamados etc. | ✅ papel conferido no servidor em todas as ações; links de avisos só internos (CHECK). |
| S4 | P2 | Editor podia trocar o PDF de material publicado ou tirá-lo do ar sem revisão. | ✅ trigger `guard_material_files` + regra em `set_material_status` (014). |
| S5 | P2 | `registerFile` aceitava bucket/caminho do cliente; download usa service role. | ✅ zod + CHECK de bucket no banco. |
| S6 | P2 | Open redirect pós-login (`/\evil.com`). | ✅ `src/lib/safe-next.ts` + teste unitário. |
| S7 | P2 | Sem rate limiting (login, cadastro, recuperação de senha, chamados). | ✅ `src/lib/rate-limit.ts` (contador no banco, chave HMAC do IP/e-mail). |
| S8 | P3 | Webhook: id assinado (query) não era comparado ao id do corpo. | ✅ recusa divergência. |
| S9 | P3 | Downloads em rajada paralela podiam passar do limite por hora. | ✅ `pg_advisory_xact_lock` por usuário em `register_download`. |
| S10 | P3 | Exportação CSV sujeita a injeção de fórmula. | ✅ prefixo `'` em células `= + - @`. |
| S11 | P3 | Editor via indicadores financeiros (MRR, receita). | ✅ só administrador (014). |
| S12 | P3 | E-mail do chamado podia ser forjado. | ✅ trigger usa o e-mail da conta. |
| S13 | P3 | `rls_auto_enable` (event trigger) executável via API. | ✅ revogado (012). |
| S14 | P1 | Proteção contra senhas vazadas desligada no Supabase Auth. | 👤 Supabase → Authentication → Passwords. |
| S15 | P2 | `sharp` (via Next) com CVEs de libvips. Imagens são geradas só por scripts locais/admin; risco baixo. | ✅ 31/12 (sharp 0.35.6) |
| S16 | P3 | Sem Content-Security-Policy; `register_download` chamável direto (hash de IP forjável no registro). | CSP ✅ parcial: aplicada `object-src 'none'; base-uri 'self'; frame-ancestors 'none'`; política completa em **Report-Only** — 25 páginas (site, professor, admin, visualizador de PDF) sem violações; falta observar em produção (login Google, ida ao Mercado Pago) antes de aplicar. `register_download` ⏳. |
| S17 | P3 | Cupom: resgate contado ao criar assinatura pendente (não no pagamento); trocar forma de pagamento contava de novo; cupom expirado era ignorado em silêncio (cobrava preço cheio). | ✅ migration 017: contado no banco quando o pagamento ativa a assinatura (uma vez, atômico); checkout recusa cupom expirado/esgotado com mensagem. |

Verificado correto: middleware com `getUser()`; service role só no servidor e após validar usuário; webhook com HMAC + timestamp + idempotência + valor; RLS em todas as tabelas; isolamento entre professores; `effective_user()` impede consultar assinatura/série de terceiros; trigger impede autopromoção de papel.

## Desempenho e escala
| # | P | Problema | Status |
|---|---|---|---|
| D1 | P2 | 24 políticas RLS reavaliavam `auth.uid()`/`is_admin()` por linha. | ✅ migration 012 (`(select …)`, mesma regra). |
| D2 | P2 | 32 chaves estrangeiras sem índice (favoritos, coleções, assinaturas, pagamentos…). | ✅ 19 índices nos caminhos usados (012). Restantes são tabelas pequenas/admin. |
| D3 | P2 | Páginas autenticadas 2,8–4,7 s até networkidle (desktop). | ⏳ medir após 012; revisar consultas em série no layout. |
| D4 | P3 | Políticas permissivas múltiplas (admin_write FOR ALL + read_all) em tabelas de catálogo. | ⏳ baixo impacto (tabelas pequenas). |

Planejamento de capacidade: ver `ROADMAP.md` → "Escala".

## UX (produção)
✅ corrigidos: "Avaliaçãos" no voltar; botões "Baixar colorida/preto e branco/para colorir"; título da aba com o nome do material; pasta sem pré-seleção ("Salvar em pasta…"); "hoje" no fuso de São Paulo (planejador/calendário/início); páginas 404 e de erro em português; "Material removido ou arquivado"; rótulo acessível na contestação.
✅ também: lista de aparelhos legível; tour salvo na conta (`preferences.tour_seen_at`, não reaparece em outro aparelho); calendário mensal no celular mostra marcadores + lista do mês; E2E limpa os próprios dados ao terminar.
✅ **Bug intermitente encontrado no E2E (também em produção, ~1 em 3 cliques):** clicar num evento do calendário às vezes não fazia nada — a navegação do cliente do Next (15.5) recebia a resposta mas não aplicava. Links internos do calendário viraram links comuns (página renderizada no servidor); 5/5 em seguida. Causa raiz no roteador não isolada; monitorar outros filtros por parâmetro.
⏳ pendentes: filtros do acervo exigem "Filtrar".

# Auditoria independente — 11/12/2026 (Fase 2, após a publicação de 0.11.0)

Método: três auditorias separadas (cobrança/concorrência, autorização/vazamento, desempenho/custo), leitura de código e funções do banco,
logs do Postgres e da Vercel em produção. Premissa: testes aprovados **não** provam ausência de problemas — cada item abaixo foi lido no código.

## Cobrança e concorrência
| # | P | Problema | Status |
|---|---|---|---|
| B1 | P0 | Pagamento aprovado em assinatura já `expired` era registrado e ignorado (`ignored_expired`): o professor pagava e ficava sem acesso. Acontecia com Pix pago entre o 4º e o 10º dia após o vencimento (o cron expira em vencimento+3; o Pix vale até vencimento+10) e com cartão após o lapso. | ✅ migration 020: reativa por um ciclo se não houver outra assinatura viva; se houver, registra, abre chamado e auditoria (`needs_review`) — nunca silencioso. 6 testes em `security.sql`. |
| B2 | P1 | Estorno/chargeback expirava a assinatura inteira, inclusive meses pagos por outros pagamentos. | ✅ 020: desconta um ciclo; expira só se o período acabou; estorno repetido é idempotente (`payments.refunded_at`). |
| B3 | P1 | `startCheckout` podia marcar como `expired` uma assinatura pendente que o webhook acabara de ativar (corrida entre trocar a forma de pagamento e o pagamento). | ✅ descarte condicional (`status = 'pending'`) com contagem de linhas; preapproval/cobranças só são canceladas depois. |
| B4 | P2 | Corrida entre dois cliques de checkout com planos/formas diferentes reaproveitava a pendente errada. | ✅ confere plano, forma e preço; senão pede para recarregar. |
| B5 | P0/P2 | Cron Pix: `limit(200)` sem ordem (assinaturas podiam nunca receber cobrança), chamada ao Auth por assinatura mesmo com cobrança já criada, sem orçamento de tempo. | ✅ ordem por vencimento, pula quem já tem cobrança viva, orçamento de 40 s (restante na próxima execução), erro ao expirar cobranças registrado. |
| B6 | P1 | `coupons.duration_cycles` não é aplicado (desconto vale para sempre); `max_redemptions` pode ser ultrapassado por checkouts simultâneos; sem limite de uso por professor nem restrição por plano. | ✅ 31/12 (migration 029): ciclos, reserva de vaga, uso por professor e por plano. Desconto por tempo limitado vale só no Pix. |
| B7 | P2 | Preapproval de cartão não é cancelada quando a assinatura expira por falta de pagamento; cobrança posterior agora reativa (B1), mas o professor pode não querer. | ⏳ decidir regra comercial (👤): cancelar a preapproval no lapso ou manter tentativa. |
| B8 | P2 | Primeira cobrança Pix usa a data de hoje como vencimento: pendente aberta em dias diferentes gera cobranças diferentes. | ⏳ (a anterior expira; risco é pagamento duplo → agora vira chamado, não perda). |
| B9 | P2 | Assinatura cancelada com dias restantes pode iniciar nova compra; a nova começa do zero (perde os dias). | ⏳ |
| B10 | P3 | Cancelamento falha se a preapproval já estiver cancelada no MP; pagamento a menor não gera alerta (fica `pending_review`); plano anual mostra "/mês" em um ponto; janela de replay do webhook de 24 h. | ⏳ |

## Autorização e dados pessoais
| # | P | Problema | Status |
|---|---|---|---|
| A1 | P1 | Editor podia sobrescrever o PDF de material aprovado direto no Storage (política `staff_update_private`). | ✅ 019: só revisor/admin. |
| A2 | P1 | Editor podia alterar por UPDATE direto material aprovado/agendado/publicado. | ✅ 019 (`staff_update` com USING e WITH CHECK). |
| A3 | P2 | Material arquivado voltava ao acervo sem nova revisão, mesmo com arquivo trocado. | ✅ 019: exige revisão aprovada posterior ao arquivo atual. |
| A4 | P2 | Editor criava/apagava avisos para todos os professores. | ✅ 019: só admin. |
| A5 | P2 | Conta da equipe suspensa mantinha os poderes (`is_staff`/`is_admin`). | ✅ 019 no banco + `requireStaff` confere `suspended_at`. |
| A6 | P3 | Histórico de status gravado pelo app era recusado pela RLS (4 erros nos logs). | ✅ 019 (`staff_insert` com `changed_by = auth.uid()`). |
| A7 | P2 | LGPD: editor lê todos os perfis, chamados e downloads (precisa só do conteúdo). | ⏳ restringir leitura a revisor/admin ou a views sem dados pessoais. |
| A8 | P3 | Rota de download usava `x-forwarded-for` direto; `planSlugOf` usava a service role antes de validar a sessão; callback/confirm de Auth sem `safeNext`. | ✅ `clientIp()`, sessão validada antes, `safeNext`. |
| A9 | P3 | `log_admin_action` aceita ação em texto livre; `reviewGradeRequest` confere papel diferente do banco; staff consulta assinatura de qualquer usuário. | ⏳ |

## Desempenho, custo e escala
| # | P | Problema | Status |
|---|---|---|---|
| P1 | P0 | Download monta o PDF inteiro na memória; resposta da Vercel limitada a 4,5 MB (upload aceita 50 MB) → PDF grande falha. | ✅ upload limitado a 4 MB com mensagem; download recusa acima de 4,4 MB com log (maior PDF atual: 525 KB). URL assinada fica para quando houver PDFs maiores. |
| P2 | P0 | `register_download` conta o download antes de carregar o arquivo: falha consome cota e não deixa log. | ✅ falha ao preparar o arquivo desfaz o registro (devolve a cota) e grava o motivo no log. |
| P3 | P1 | Consultas sem paginação truncam em 1000 linhas (mapa do admin, revisão, exportação, contagens). | ✅ mapa do admin e fila de revisão via RPC agregada (022/024). ⏳ exportação CSV e painel de diversidade (hoje < 1000 linhas). |
| P4 | P1 | Índices: `downloads(created_at)` para métricas; `materials(grade_id, kind, status, published_at desc)` para o acervo; `rate_limits(window_start)`. | ✅ migration 021. |
| P5 | P1 | Sem retenção para `downloads`, `audit_logs`, `webhook_events`, `rate_limits`. | ⏳ |
| P6 | P1 | Limites por IP (cadastro 8/h, login 30/5 min) baixos para escola com NAT. | ✅ 31/12: login 150/5 min e cadastro 60/h por IP; por e-mail, 8/5 min (login) e 5/h (cadastro). |
| P7 | P2 | ~7 idas ao banco por página logada; cascatas no acervo e na página do material; `/amostras` dinâmica por cookie. | ✅ 31/12: sessão validada localmente, disciplinas em cache, material buscado uma vez, `/amostras` estática. |
| P8 | P3 | Erros de UUID vazio em início/perfil para conta sem série (6 nos logs). | ✅ consultas puladas sem série. |
| P9 | P3 | Backups: plano Free do Supabase não tem backup restaurável. | 👤 Pro recomendado antes de escalar a cobrança. |

## Incidente operacional — 11/12/2026 06:17 UTC
Ao rodar o simulador de cobrança (`tests/integration/billing-mp.mjs`) contra o banco de produção, a limpeza final executou
`DELETE webhook_events WHERE provider = 'mercadopago'` e apagou **todo** o registro de webhooks do Mercado Pago, não só os eventos do teste.
- **Impacto:** perdido o histórico de notificações recebidas (provavelmente as do Pix real de R$ 1,00 de 06/12 e das 2 assinaturas vivas; quantidade exata desconhecida — logs antigos fora da retenção, plano Free sem backup).
- **Sem impacto em dinheiro/acesso:** `payments` (1 pagamento real) e `subscriptions` intactos; reenvio de evento antigo continua seguro (`payments.applied_at` impede aplicar duas vezes).
- **Correção:** o script agora apaga só os eventos dos ids simulados que ele mesmo enviou. Causa de fundo: testes de integração rodam no banco de produção por falta de staging (ver ROADMAP → Teste de carga). Recuperação possível do histórico: painel do Mercado Pago → Webhooks → histórico de notificações.

Teste de carga: **não** executado contra produção (proibido). Plano em `ROADMAP.md` → "Escala": projeto Supabase de staging + preview da Vercel + k6 com dados sintéticos.

# Autoanálise — 31/12/2026
Medido no banco e no site em produção. Continuam abertos: B7–B10, A7, A9, P3, P5.
| P | Achado | Situação |
|---|---|---|
| P0 | Sem backup restaurável (Supabase Free), com vendas anuais abertas. | 👤 plano Pro |
| P0 | `/fundadoras` promete letra cursiva e de máquina e guia em todas as atividades; o acervo não tem as letras, e o 5º ano está sem guia (0 de 180) e com cinza em 90 de 180. | 👤 conteúdo até 01/02 |
| P0 | 0 objetivos do Currículo cadastrados e 0 materiais vinculados; a página diz que as atividades são organizadas pelos objetivos. | 👤 fonte oficial/códigos |
| P1 | Conta de teste com papel de administrador (e mais 4 contas e2e) em produção. | 👤 autorizar remoção |
| P1 | Chaves compartilhadas no chat ainda sem registro de troca; proteção contra senha vazada desligada. | 👤 |
| P1 | Cobrança real ligada, mas só houve 1 pagamento (Pix R$ 1); cartão nunca concluído. | 👤 ciclo real ou sandbox |
| P1 | Termos, Privacidade e Assinatura exibem "Minuta"; a política de assinatura descreve renovação automática, diferente da oferta fundadora. | 👤 jurídico |
| P1 | Contato público vazio em `/contato`. | 👤 confirmar número |
| P2 | 180 atividades de fevereiro do 1º ano sem revisão registrada; 5 materiais demonstrativos publicados. | 👤 |
| P2 | Armazenamento: 707 MB de 1 GB. | 👤 |
| P2 | `next` 15.5.29 e `sharp` com avisos de segurança; há correção menor (15.5.31). | ✅ 31/12: next 15.5.31; `npm audit` sem avisos. |
| P2 | Fundadora não conseguia excluir a conta (mensagem mandava usar botão inexistente). | ✅ 31/12 |
