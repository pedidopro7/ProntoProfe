# Homologação pré-lançamento — 06/12/2026

- **URL:** https://pronto-profe-nu.vercel.app (Production, projeto `pedido-pro/pronto-profe`)
- **Commit testado em produção:** `e61cf58` (deploy `dpl_FB4hRvN816D6KsF7GML7h4HeszbN`, READY)
- **Mercado Pago na Vercel:** credencial de produção + webhook (modo produção) configurados; `MP_ENV=production`; **cobrança real travada** (`billing.charge_real_payments=false`).

## Resultados
| # | Cenário | Resultado | Ambiente | Evidência |
|---|---|---|---|---|
| 1.1 | Cadastro pelo formulário público (janela anônima, e-mail mail.tm novo) | PASSOU | Produção | Mensagem "Enviamos um link"; log Auth `user_confirmation_requested` 200 |
| 1.2 | Exatamente 1 conta no Auth, perfil `teacher`, sem séries/assinatura | PASSOU | Produção + Supabase | 1 usuário, 1 identidade, role=teacher, licença PP-xxxxxx |
| 1.3 | Mesmo e-mail cadastrado de novo | PASSOU (após correção) | Produção | Antes: "Não foi possível concluir" (500 duplicate key). Agora: "Este e-mail já possui cadastro…"; continua 1 conta |
| 1.4 | Entrega do e-mail de confirmação | PASSOU | Produção | Chegou ("Confirm your email address", remetente padrão Supabase, template em inglês) |
| 1.5 | Link do e-mail confirma e leva ao domínio/onboarding | **BLOQUEADO** | Produção | Conta confirmada (log `user_signedup`), mas redireciona para `http://localhost:3000` — Site URL/Redirect URLs do Supabase Auth não configuradas |
| 1.6 | Link aberto em outro aparelho (PKCE) | CORRIGIDO (código) | — | Antes: "link inválido". Agora: "E-mail confirmado! Entre…" (`/auth/callback`) |
| 1.7 | Limite de e-mails do Supabase | **BLOQUEADO** | Produção | Log Auth `429 over_email_send_rate_limit` no 2º/3º e-mail da hora (recuperação e 2º cadastro) |
| 1.8 | Recuperação de senha com link do e-mail | **BLOQUEADO** | Produção | E-mail não enviado (429). Mesmo enviado, o link cairia em localhost (1.5) |
| 1.9 | Primeiro login → onboarding com 1 série (2º ano) | PASSOU | Produção | Conta nova* |
| 1.10 | Série persiste: logout/login e celular | PASSOU | Produção, emulador iPhone 13 | Perfil e banco com 2º ano |
| 1.11 | Senha incorreta | PASSOU | Produção | "E-mail ou senha incorretos." |
| 1.12 | Acúmulo: 2 séries; 3ª bloqueada na UI e na API | PASSOU | Produção + API | UI mantém no máx. 2; RPC recusa 3 ("Selecione um ou dois anos") |
| 2.1 | Sem assinatura: dashboard, catálogo, filtros, busca, avaliações, jogos, biblioteca, calendário | PASSOU | Produção | CTA de assinatura; 3º ano → 404; download pago → /app/assinatura; amostra grátis baixa |
| 2.2 | Assinatura ativa: PDF autorizado abre, identificação correta, histórico | PASSOU | Produção | PDF 2 pág., licença da conta + código D-XXXX-XXXX no metadado e no histórico (assinatura criada no banco: cobrança real travada) |
| 2.3 | Assinatura vencida bloqueia download (servidor e banco) | PASSOU | Produção + banco | Redireciona; `register_download` → ASSINATURA_NECESSARIA |
| 2.4 | Planejamento: criar, editar, persistir, excluir | PASSOU | Produção | Recarregado; 404 após excluir |
| 2.5 | Relatório: revisão obrigatória antes da impressão | PASSOU | Produção | Impressão bloqueada → liberada após revisar |
| 2.6 | Calendário, perfil, favoritos e pastas persistem | PASSOU | Produção | Após recarregar |
| 3.1 | Admin localiza o professor novo (série, assinatura, licença) | PASSOU | Produção | /admin/professores |
| 3.2 | Troca de série: **Aprovar** no admin | PASSOU (após correção) | Produção | **Bug crítico corrigido:** "Aprovar" gravava `rejected`. Agora approved → notificação → catálogo muda (3º visível, 2º 404) |
| 3.3 | Troca de série: Recusar | PASSOU | Produção | rejected; séries mantidas; notificação |
| 3.4 | Atendimento: abrir, responder, encerrar | PASSOU | Produção | Resposta visível ao professor |
| 3.5 | Admin: PDF de teste → Storage privado → revisão → aprovar → publicar → arquivar | PASSOU | Produção | Professor da série vê e baixa; arquivado → 404 |
| 3.6 | Planos (R$ 39,90 / R$ 49,90), auditoria, financeiro, configurações | PASSOU | Produção | Auditoria registra `grade_change.reviewed` |
| 3.7 | Editor: cria/envia para revisão; não aprova/publica; sem financeiro/planos/config/auditoria | PASSOU | Produção + banco | Opções ausentes; RPC/UPDATE recusados |
| 3.8 | Professor e visitante sem admin; isolamento entre professores | PASSOU | Produção + API | /app, /entrar, export 403; B não lê/altera dados de A |
| 4.1 | Cartão: pendente, 1º pagamento, renovação, falha, cancelamento confirmado no gateway, acesso até o fim | PASSOU | **Simulador** da API MP + app + banco real | 19/19 (`tests/integration/billing-mp.mjs`) |
| 4.2 | Pix: 1ª cobrança, aprovação, liberação, cron gera a seguinte (1x), extensão, estorno | PASSOU | **Simulador** | idem |
| 4.3 | Cliques repetidos, reentrega/concorrência de webhook, valor divergente, voltar sem pagar, R$ 49,90 | PASSOU | **Simulador** + banco | 1 assinatura/1 cobrança; 5 notificações → 1 renovação; valor menor não libera |
| 4.4 | Painel distingue cobrança Pix pendente/paga/vencida | PASSOU (novo) | Local | Lista "Cobranças Pix" com status |
| 4.5 | API real do MP aceita preferência Pix (formato ProntoProfe) | PASSOU | **API real** (06/12) | 201 + init_point; Pix habilitado. Preapproval com e-mail fictício → 400 (exige pagador real/teste) |
| 4.6 | Ciclo real no Mercado Pago (pagar cartão/Pix, webhook real, renovação, cancelamento) | **BLOQUEADO** | — | Credencial é de **produção** e a cobrança real está travada; sem sandbox ativo |
| 5.1 | Webhook MP publicado | PASSOU | Produção | Sem assinatura válida → 401 |
| 5.2 | Cron agendado executa | PASSOU | Produção | Log Vercel 05/12 09:17:35 UTC `[cron] ok` |
| 5.3 | Logs de erro (24h) | PASSOU | Vercel | Nenhum erro/fatal |
| 5.4 | Celular | PASSOU (emulador) | Emulador iPhone 13 | Sem rolagem horizontal; login, navegação, material, assinatura |
| 5.5 | PWA instalada em Android/iPhone físicos | **BLOQUEADO** | — | Sem aparelho físico |
| 5.6 | Typecheck, lint, build, unitários, banco, E2E | PASSOU | Local + Produção | 28/28 unit; banco 45/45; E2E 38/38 + jornada do zero 24/24 em produção |

\* Por causa do limite de e-mail (1.7), as contas da jornada completa foram criadas pela API admin (confirmadas, sem perfil/série/assinatura) e seguiram pela interface pública a partir do primeiro login.

## Erros encontrados e corrigidos
1. **Admin "Aprovar" troca de série recusava** (valor do botão não chegava à server action) — `e61cf58`.
2. Cadastro repetido mostrava erro genérico — `7b9f221`.
3. Link de confirmação aberto em outro navegador/aparelho mostrava "link inválido" — `7b9f221`.
4. Cancelamento de assinatura pendente sem confirmação na tela — `ab1e3cc`.
5. Painel sem histórico/estado das cobranças Pix — `7b9f221`.

## Dependências do responsável
1. Supabase → Authentication → URL Configuration: Site URL `https://pronto-profe-nu.vercel.app`; Redirect URLs `https://pronto-profe-nu.vercel.app/auth/callback` e `https://pronto-profe-nu.vercel.app/auth/confirm`.
2. Supabase → Authentication → Emails → SMTP Settings: SMTP próprio (ex.: Resend com domínio verificado). Opcional: traduzir os templates.
3. Mercado Pago: liberar o primeiro ciclo real (ligar `charge_real_payments`) **ou** voltar temporariamente ao token de teste para homologar no sandbox. Pagamento deve ser feito por outra conta (não a do vendedor).
4. PWA: instalar em um Android e um iPhone e conferir ícone, tela cheia e offline.
5. Renovar credenciais compartilhadas no chat (Supabase secret, MP Access Token/Client Secret, assinatura do webhook) e atualizar a Vercel.

## Atualização 06/12 (tarde) — e-mail e login
| Cenário | Resultado | Evidência |
|---|---|---|
| Confirmação de cadastro com e-mail real | PASSOU | Remetente "ProntoProfe <prontoprofe@gmail.com>", assunto "Confirme seu e-mail no ProntoProfe", modelo próprio; link → /onboarding |
| Recuperação de senha com e-mail real | PASSOU | Assunto "Crie uma nova senha no ProntoProfe"; link → /redefinir-senha; nova senha funciona; antiga recusada |
| Redirects do Supabase Auth | PASSOU | Site URL/Redirect URLs configuradas |
| Login com Google até a tela do Google | PASSOU | Provedor ativo; retorno para /auth/callback do domínio |
| Login com Google completo (conta real) | PENDENTE | Requer teste manual com uma conta Google |
