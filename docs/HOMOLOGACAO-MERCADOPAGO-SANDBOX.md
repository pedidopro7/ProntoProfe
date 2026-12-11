# Homologação do Mercado Pago em sandbox (sem cobrança real)

Atualizado em 11/12/2026. Estado: **preparada, não executada** — faltam credenciais de teste (👤). Nenhum pagamento real é feito nesta homologação.

## O que já está comprovado sem o Mercado Pago real
`tests/integration/billing-mp.mjs` sobe um **simulador da API do Mercado Pago** (preapproval, preferences, payments, authorized_payments, com idempotência) e usa o app real + navegador real + banco real, com webhooks assinados (`x-signature`). Cobre cartão recorrente e Pix por vencimento: clique duplo, webhooks duplicados e simultâneos, valor divergente, cancelamento confirmado na API, renovação a partir do vencimento, estorno de um ciclo, estorno do último ciclo, pagamento após a expiração (reativação) e cron rodando duas vezes. Ver `TESTES.md` para o último resultado.

O simulador **não** prova: formato real das respostas atuais da API, regras do checkout hospedado, comportamento real de retentativas da assinatura, entrega real dos webhooks. Isso é o que a sandbox resolve.

## O que o responsável precisa providenciar (nunca colar no chat)
1. No painel do Mercado Pago → Suas integrações → aplicação ProntoProfe → **Credenciais de teste**: `Access Token` de teste.
2. **Usuários de teste** (vendedor e comprador) em Suas integrações → Contas de teste. Assinaturas (`/preapproval`) em sandbox exigem que o pagador seja um usuário de teste — conferir na documentação atual antes de começar.
3. **Webhook de teste**: em Webhooks → modo de teste, URL `https://<preview>/api/webhooks/mercadopago?source_news=webhooks`, eventos **Pagamentos** e **Planos e assinaturas**; copiar a assinatura secreta.
4. Na Vercel, **somente no ambiente Preview** (nunca em Production): `MP_ACCESS_TOKEN` = token de teste, `MP_WEBHOOK_SECRET` = segredo do webhook de teste, `MP_ENV=sandbox`. Production continua com as credenciais reais e `MP_ENV=production`.
5. Um deploy de preview (a branch de produção hoje não gera previews: publicar uma branch de homologação ou usar `vercel deploy` sem `--prod`). A proteção da Vercel em previews exige login ou bypass para o webhook chegar — liberar o caminho `/api/webhooks/mercadopago` com Protection Bypass.

Observação: o preview usa o **mesmo banco de produção** (não há staging). As contas usadas devem ser só as de teste (`e2e.cobranca@prontoprofe.test`). Alternativa mais segura: projeto Supabase de staging (ver ROADMAP → Teste de carga), que exige autorização por custo/limite de projetos.

## Cartões de teste (Brasil)
Validade 11/30 · CVV 123 (Amex 1234) · CPF 12345678909. Fonte: referência oficial empacotada no plugin do Mercado Pago (conferir em mercadopago.com.br/developers → Cartões de teste).

| Tipo | Bandeira | Número |
|---|---|---|
| Crédito | Mastercard | 5031 4332 1540 6351 |
| Crédito | Visa | 4235 6477 2802 5682 |
| Crédito | Amex | 3753 651535 56885 |
| Débito | Elo | 5067 7667 8388 8311 |

Nome do titular define o resultado: `APRO` aprovado · `CONT` pendente · `FUND` sem saldo · `SECU` CVV inválido · `EXPI` vencido · `CALL` requer autorização · `OTHE` erro geral.

## Roteiro (cada item com evidência: id do pagamento, linha em `payments`/`subscriptions`/`webhook_events`)
| # | Cenário | Esperado no ProntoProfe |
|---|---|---|
| 1 | Cartão `APRO` | preapproval `authorized`; pagamento `approved` → assinatura `active`, período +1 mês, notificação; download liberado |
| 2 | Cartão `FUND` / `SECU` | assinatura continua `pending`; nenhum acesso; nenhum erro 5xx |
| 3 | Cartão `CONT` | pagamento `pending` registrado; acesso só após aprovação |
| 4 | Pix: abrir cobrança, clicar 2× | 1 assinatura, 1 cobrança, 1 preferência (idempotência) |
| 5 | Pix aprovado (simular aprovação no painel de teste) | cobrança `paid`; assinatura `active` |
| 6 | Mesmo webhook reenviado (painel → reenviar) | `duplicate`, nenhum período extra |
| 7 | Webhook com assinatura inválida | 401; nada aplicado |
| 8 | Cancelar no app (cartão) | preapproval `cancelled` confirmado na API; acesso até o fim do período |
| 9 | Estorno do pagamento no painel | desconta um ciclo; expira só se não houver outro ciclo pago |
| 10 | Pagamento após a expiração (Pix pago entre o 4º e o 10º dia) | reativa por um ciclo (`reactivated`) ou abre chamado se houver outra assinatura viva (`needs_review`) |
| 11 | Renovação do cartão (aguardar a cobrança mensal de teste ou disparar pelo painel) | `subscription_authorized_payment` → período estende a partir do vencimento |
| 12 | Cron 2× perto do vencimento Pix | 1 cobrança nova por vencimento; aviso ao professor |

Critério de aprovação: todos os itens com evidência e `webhook_events` sem erro pendente (exceto `needs_review` intencional). Só então considerar a cobrança homologada em sandbox.

## Pix avulso × cartão recorrente (como o sistema distingue)
- **Cartão**: assinatura no Mercado Pago (`/preapproval`, `external_reference = sub:<id>`); renovações chegam como `subscription_authorized_payment`; cancelamento é feito na API e confirmado antes de marcar no banco.
- **Pix**: não existe recorrência — uma preferência do Checkout Pro **restrita a Pix** por vencimento (`external_reference = charge:<id>`), válida até vencimento + 10 dias; o cron gera a próxima N dias antes (`billing.pix_days_before_due`).
- Estados da assinatura: `pending` (aguardando 1º pagamento) → `active` → `past_due` (venceu, dentro da carência `billing.grace_days`) → `expired`; `canceled` mantém acesso até o fim do período.

## Bloqueios desta sessão
- Servidor MCP do Mercado Pago e documentação oficial bloqueados pela rede do ambiente (proxy 403) — revisão feita no código e com a referência empacotada no plugin.
- Sem credenciais de teste: nenhum teste contra a sandbox real foi executado.
