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
| S15 | P2 | `sharp` (via Next) com CVEs de libvips. Imagens são geradas só por scripts locais/admin; risco baixo. | ⏳ atualizar Next quando houver versão com sharp ≥ 0.35. |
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
