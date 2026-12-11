# Checkpoint — operação de desenvolvimento intensivo

**Atualizado:** 11/12/2026 · **Branch de trabalho:** `claude/intensivo-qualidade` (a partir de `0407df3`).
**Produção** (`claude/prontoprofe-setup-infra-f83ze5` → https://pronto-profe-nu.vercel.app) **não foi alterada no código** — publicar exige autorização do responsável.

## Publicação 11/12/2026 (autorizada pelo responsável)
- Antes: produção = deploy `dpl_hDFvYsHtEDx6pHkp9j9mHwuVWniJ`, commit `0407df3` (candidato a rollback na Vercel).
- Publicado por fast-forward (sem force push) de `claude/intensivo-qualidade` → `claude/prontoprofe-setup-infra-f83ze5`. Bundle de segurança em `backups/` (fora do git).
- **Rollback:** Vercel → Deployments → `dpl_hDFvYsHtEDx6pHkp9j9mHwuVWniJ` → Instant Rollback. Compatível com o banco: migrations 012–017 são aditivas; com o código antigo, publicar exige revisão (falha segura com mensagem) e a auditoria antiga continua sem gravar (já era assim). Não reverter migrations.
- **Backup do banco: indisponível** — Supabase no plano Free (sem backups restauráveis). Ver pendências.

## Fase 2 — após a publicação (11/12)
- Publicado `4b48303` (deploy `dpl_BAPoVtBbZyvSEF4y3d2BFZXuNqch`); E2E 40/40 em produção; logs revisados.
- Migrations **018** (gratuito × assinante), **019** (auditoria do editor) e **020** (pagamento em expirada/estorno) aplicadas — todas aditivas. Rollback de código continua compatível: com o código 0.11.0, a conta gratuita que passa do limite vê erro genérico (o banco recusa), sem perda de dados; 019/020 não exigem código novo.
- 0.12.0 publicada (`35ab7a5`, deploy `dpl_Ef2rdZbKXSFQVExjMZJMpCv1h7em`); E2E em produção 40/41 — a falha era do próprio teste (navegava antes da server action terminar), corrigido.
- **0.13.0 publicada** (`85e27bf`, deploy `dpl_EdqUkX6fyBtWw8RR8JxE4gSqix5Z`), E2E em produção 42/42, logs limpos. Conteúdo: migrations **021** (índices), **022** (matriz de cobertura), **023** (duplicatas, hash dos PDFs), **024** (fila sem revisão no banco) — aplicadas, aditivas; código em 0.13.0 com E2E local 42/42 e simulador de cobrança 21/21. Rollback de código segue compatível (funções novas só são usadas pelo código novo).
- ⚠️ Incidente: o simulador de cobrança apagou todo `webhook_events` (log) — sem impacto em pagamentos/assinaturas. Detalhes em AUDITORIA.md.

## Estado atual
- Banco de produção: migrations 012–016 **aplicadas** (aditivas, não destrutivas). Efeito visível em produção com o código antigo: "Publicar agora"/"Aprovar" no admin passam a exigir a revisão pedagógica e mostram a mensagem "Faça a revisão pedagógica (checklist) antes de aprovar." — a tela de revisão só existe no código novo. **Por isso o deploy desta branch é a próxima decisão.**
- Código: ver CHANGELOG 0.11.0; auditoria completa e status de cada item em `AUDITORIA.md`; testes em `TESTES.md`; plano e escala em `ROADMAP.md`.

- Migration 017 (cupom) aplicada. Até o deploy, o código antigo conta o cupom na abertura do checkout **e** o banco conta de novo no pagamento — sem impacto hoje (não há cupons cadastrados); não criar cupons limitados antes do deploy.

## Decisões pendentes do responsável
1. Autorizar publicar `claude/intensivo-qualidade` em produção (merge na branch de produção).
2. Revisar o pacote 1º ano/fevereiro (180 atividades publicadas antes da revisão obrigatória) em `/admin/revisao?fila=sem-revisao` — continuam visíveis até alguém pedir correções.
3. Conteúdo do 2º ao 5º ano (catálogo vazio para esses anos — maior risco comercial).
4. Preencher contato público (Admin → Configurações → `contact`).
5. Ativar proteção contra senhas vazadas (Supabase → Authentication → Passwords).
6. Ferramentas (planejador, relatórios, calendário) gratuitas para todos ou só para assinantes — hoje o texto dos planos e o acesso não coincidem.
7. Credenciais **sandbox** do Mercado Pago para homologar pagamento sem cobrança real.

## Próximas ações técnicas (sem depender do responsável)
Aplicar a CSP completa após observar produção; consultas das páginas logadas (layout) em paralelo/cache; filtros do acervo sem botão "Filtrar"; políticas permissivas múltiplas (advisor); `sharp` (CVE via next).
