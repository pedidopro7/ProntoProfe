# Pendências reais (05/12/2026)

## Bloqueiam o lançamento da assinatura
1. **Asaas sandbox** — criar conta em sandbox.asaas.com, gerar chave de API e, na Vercel (`pronto-profe` → Settings → Environment Variables, Production+Preview):
   `ASAAS_API_URL=https://api-sandbox.asaas.com/v3`, `ASAAS_API_KEY`, `ASAAS_WEBHOOK_TOKEN` (valor forte criado por você). Redeploy.
   No painel Asaas → Integrações → Webhooks: URL `https://pronto-profe-nu.vercel.app/api/webhooks/asaas`, mesmo token, eventos de Cobrança e Assinatura, versão v3.
   **Teste bloqueado:** checkout real (fatura Pix/cartão de teste) e eventos reais do sandbox. A lógica foi homologada com eventos simulados (12/12).
2. **Supabase Auth → URL Configuration:** Site URL `https://pronto-profe-nu.vercel.app`; Redirect URLs `https://pronto-profe-nu.vercel.app/auth/callback` e `/auth/confirm`. (Não é legível/editável pelas ferramentas desta sessão.)
3. **E-mail:** Supabase Auth → SMTP próprio (ex.: Resend) — o SMTP padrão tem limite muito baixo. **Teste bloqueado:** entrega real de confirmação e recuperação (exige caixa de e-mail real; não enviamos para endereços de teste).
4. **Supabase Auth → proteção contra senhas vazadas** (Authentication → Passwords) — alerta ativo no Advisor.

## Antes da abertura pública
5. Contas de teste: `e2e.admin`, `e2e.assinante`, `e2e.gratuito`, `e2e.cobranca`, `e2e.editor` (@prontoprofe.test). Limpeza pronta: `node scripts/cleanup-test-data.mjs --contas` (requer `.env.local` com a chave de serviço). Crie antes a sua conta admin real (SQL em DATABASE.md).
6. Arquivar os 5 materiais demonstrativos quando o acervo real estiver publicado.
7. Domínio próprio (opcional, recomendado): adicionar em Vercel → Domains; DNS no registrador; depois atualizar `NEXT_PUBLIC_SITE_URL`, Supabase Auth e webhook Asaas.
8. Trocar a chave secreta do Supabase (foi compartilhada no chat): Supabase → Settings → API Keys → nova secret key; atualizar `SUPABASE_SERVICE_ROLE_KEY` na Vercel.
9. Revisão jurídica de Termos/Privacidade/Assinatura; CNPJ e canal de atendimento público (e-mail/WhatsApp) no rodapé e em /contato.
10. Ativar cobrança real só após o ciclo completo no sandbox: trocar `ASAAS_API_URL` para produção e chave de produção; `app_settings.billing.charge_real_payments` para `true`.

## Aparelho físico
11. **PWA**: instalar no Android (Chrome → botão “Instalar aplicativo”) e no iPhone (Safari → Compartilhar → Tela de Início); conferir ícone, abertura em tela cheia e página offline. **Bloqueado:** não há aparelho nesta sessão.

## Produto (pós-lançamento)
Exportação de planejamento em PDF com a marca; visualizar todas as páginas antes de baixar; e-mails transacionais próprios.
