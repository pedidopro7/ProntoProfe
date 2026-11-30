# Status do projeto — 30/11/2026

## ✅ Funcional e testado
Fundação (Next.js, design system, identidade), banco completo com RLS e migrations aplicadas, landing comercial com SEO/OG, autenticação (e-mail/senha, recuperação, confirmação, encerramento de sessões), onboarding com regra de ano/acúmulo, dashboard, atividades/avaliações/jogos com filtros e busca, download protegido e personalizado, biblioteca (favoritos, pastas, histórico), planejador, relatórios com revisão obrigatória, calendário, notificações, perfil (troca de série, dispositivos, exportação), atendimento, painel administrativo (13 seções, métricas reais), fluxo editorial, antiabuso, PWA, páginas legais (minutas).

## 🟡 Implementado, aguardando credenciais/homologação
- Pagamentos Asaas (checkout, cancelamento, webhook idempotente, cron) — requer `ASAAS_API_KEY` (sandbox), `ASAAS_WEBHOOK_TOKEN`, `SUPABASE_SERVICE_ROLE_KEY`.
- Upload de PDFs ao Storage privado e download deles — requer `SUPABASE_SERVICE_ROLE_KEY` no servidor.
- Exclusão automática de conta — requer service role (até lá, orienta via Atendimento).
- Login Google — requer configurar provedor no Supabase e `NEXT_PUBLIC_GOOGLE_AUTH_ENABLED=true`.
- Deploy Vercel — projeto não encontrado pelas ferramentas desta sessão.

## 🔴 Depende de decisão / equipe
Preço final e adicional de acúmulo · conteúdo curricular oficial (objetivos, grade de componentes, calendário letivo SME) · produção do acervo real · revisão jurídica · canais de atendimento · fotos/imagens de marketing reais.

Materiais atuais são **demonstrativos** (`is_demo`), sem vínculo curricular.
