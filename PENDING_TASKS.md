# Pendências reais

## Infra / credenciais (bloqueiam homologação completa)
1. **Vercel**: criar/vincular o projeto ao repositório `pedidopro7/ProntoProfe` (não localizado no time "PedidoPro" pelas ferramentas). Root `/`, framework Next.js.
2. Variáveis na Vercel (ver `.env.example`): `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NEXT_PUBLIC_SITE_URL`, **`SUPABASE_SERVICE_ROLE_KEY`** (Supabase → Settings → API, secreta), `APP_SECRET`, `CRON_SECRET`, `ASAAS_API_URL`, `ASAAS_API_KEY`, `ASAAS_WEBHOOK_TOKEN`.
3. Supabase Auth: definir Site URL e Redirect URLs (`https://<dominio>/auth/callback`), SMTP próprio (o padrão tem limite baixo), ativar proteção contra senhas vazadas, CAPTCHA opcional, provedor Google.
4. Asaas sandbox: criar conta, gerar chave, cadastrar webhook `https://<dominio>/api/webhooks/asaas` com token; testar ciclo completo; só então produção (`app_settings.billing.charge_real_payments`).
5. Criar sua conta e promovê-la a admin (SQL em DATABASE.md). Remover/desativar contas `e2e.*` antes do lançamento.

## Conteúdo e pedagogia
6. Conferir no documento oficial o Currículo da Cidade vigente; cadastrar versão, objetivos e códigos (Admin → Currículo); marcar `grade_subjects.confirmed_by_official_doc`.
7. Cadastrar calendário letivo oficial SME 2027 quando publicado.
8. Produzir acervo real (fluxo editorial pronto); substituir/arquivar demonstrativos.

## Comercial / jurídico
9. Definir preço e regra de acúmulo (planos editáveis no Admin).
10. Revisão jurídica de Termos, Privacidade, Assinatura; nomear encarregado (DPO); CNPJ e dados no rodapé.
11. Canais de atendimento públicos (e-mail/WhatsApp).
12. Fotografias reais/licenciadas para a landing (hoje: demonstração da interface).

## Produto (próximas iterações)
13. E-mails transacionais próprios (Resend) para pagamento/renovação/novos materiais.
14. Pré-visualização em imagem da 1ª página dos PDFs (capa) e campo de capa no upload.
15. Botão de instalação PWA (Android) e instruções iOS na interface.
16. Exportação de planejamentos/relatórios em PDF no servidor (hoje: impressão/“salvar como PDF” do navegador).
17. Testes de carga, Lighthouse, backups/PITR (plano Pro).
