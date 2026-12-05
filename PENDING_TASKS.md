# Pendências reais (05/12/2026)

## Bloqueiam o lançamento da assinatura
1. **Mercado Pago (homologação)** — em mercadopago.com.br/developers → *Suas integrações* → criar aplicação (produto: Pagamentos online/Assinaturas):
   - **Credenciais de teste** → copie o *Access Token* de teste e cadastre na Vercel (`pronto-profe` → Settings → Environment Variables, Production+Preview, tipo Sensitive): `MP_ACCESS_TOKEN`. Cadastre também `MP_ENV=sandbox`.
   - **Webhooks** (na mesma aplicação, modo de teste): URL `https://pronto-profe-nu.vercel.app/api/webhooks/mercadopago`, eventos **Pagamentos** e **Planos e assinaturas** (inclui pagamentos autorizados). Copie a **Assinatura secreta** gerada e cadastre na Vercel como `MP_WEBHOOK_SECRET` (Sensitive). Faça Redeploy.
   - **Contas de teste** (Suas integrações → Contas de teste): crie um *comprador* de teste; use o e-mail dele no cadastro de um professor de homologação para pagar com os cartões/Pix de teste.
   - **Teste bloqueado até lá:** checkout real no sandbox (cartão de teste aprovado/recusado, Pix de teste) e notificações reais do MP. A lógica completa foi homologada com o simulador da API (18/18).
   - **Não** ative `MP_ENV=production` nem `charge_real_payments` antes de validar o ciclo no sandbox.
2. **Supabase Auth → URL Configuration:** Site URL `https://pronto-profe-nu.vercel.app`; Redirect URLs `https://pronto-profe-nu.vercel.app/auth/callback` e `/auth/confirm`. (Não é legível/editável pelas ferramentas desta sessão.)
3. **E-mail:** Supabase Auth → SMTP próprio (ex.: Resend) — o SMTP padrão tem limite muito baixo. **Teste bloqueado:** entrega real de confirmação e recuperação (exige caixa de e-mail real; não enviamos para endereços de teste).
4. **Supabase Auth → proteção contra senhas vazadas** (Authentication → Passwords) — alerta ativo no Advisor.

## Antes da abertura pública
5. Contas de teste: `e2e.admin`, `e2e.assinante`, `e2e.gratuito`, `e2e.cobranca`, `e2e.editor` (@prontoprofe.test). Limpeza pronta: `node scripts/cleanup-test-data.mjs --contas` (requer `.env.local` com a chave de serviço). Crie antes a sua conta admin real (SQL em DATABASE.md).
6. Arquivar os 5 materiais demonstrativos quando o acervo real estiver publicado.
7. Domínio próprio (opcional, recomendado): adicionar em Vercel → Domains; DNS no registrador; depois atualizar `NEXT_PUBLIC_SITE_URL`, Supabase Auth e URL do webhook no Mercado Pago.
8. Trocar a chave secreta do Supabase (foi compartilhada no chat): Supabase → Settings → API Keys → nova secret key; atualizar `SUPABASE_SERVICE_ROLE_KEY` na Vercel.
9. Revisão jurídica de Termos/Privacidade/Assinatura; CNPJ e canal de atendimento público (e-mail/WhatsApp) no rodapé e em /contato.
10. Ativar cobrança real só após o ciclo completo no sandbox: credenciais de **produção** do Mercado Pago em `MP_ACCESS_TOKEN`/`MP_WEBHOOK_SECRET` (webhook de produção), `MP_ENV=production` e, no Admin → Configurações, `billing.charge_real_payments = true`.

## Aparelho físico
11. **PWA**: instalar no Android (Chrome → botão “Instalar aplicativo”) e no iPhone (Safari → Compartilhar → Tela de Início); conferir ícone, abertura em tela cheia e página offline. **Bloqueado:** não há aparelho nesta sessão.

## Produto (pós-lançamento)
Exportação de planejamento em PDF com a marca; visualizar todas as páginas antes de baixar; e-mails transacionais próprios.
