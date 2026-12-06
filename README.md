# ProntoProfe

**Sua aula pronta. Seu tempo de volta.** SaaS educacional por assinatura individual para professores do Ensino Fundamental I (início: rede municipal de São Paulo).

Stack: Next.js 15 (App Router) · React 19 · TypeScript · Tailwind CSS 4 · Supabase (Postgres, Auth, Storage, RLS) · pdf-lib · Mercado Pago (pagamentos) · PWA · Vercel.

## Rodando localmente
```bash
npm install
cp .env.example .env.local   # preencha as chaves
npm run dev                  # http://localhost:3000
```
Scripts: `npm run typecheck`, `npm run lint`, `npm test` (unitários), `npm run e2e` (end-to-end; exige app rodando e `.env.test.local`), `npm run build`, `npm run demo:pdfs`.

Banco: migrations em `supabase/migrations` (já aplicadas no projeto Supabase **PRONTOPROFE**). Testes de segurança do banco: `tests/db/security.sql`.

## Documentação
| Arquivo | Conteúdo |
|---|---|
| [PRD.md](PRD.md) | Produto, regras de negócio |
| [CONTENT_GUIDE.md](CONTENT_GUIDE.md) | Como produzir e publicar conteúdos |
| [ARCHITECTURE.md](ARCHITECTURE.md) | Arquitetura e decisões |
| [DATABASE.md](DATABASE.md) | Modelo de dados, RLS, funções |
| [SECURITY.md](SECURITY.md) | Segurança, LGPD, antipirataria |
| [TEST_REPORT.md](TEST_REPORT.md) | Testes executados e resultados |
| [HOMOLOGACAO.md](HOMOLOGACAO.md) | Homologação pré-lançamento (06/12) |
| [PROJECT_STATUS.md](PROJECT_STATUS.md) | O que está pronto / em homologação / pendente |
| [PENDING_TASKS.md](PENDING_TASKS.md) | Pendências reais |
| [ROADMAP.md](ROADMAP.md) | Próximas fases |
| [AGENTS.md](AGENTS.md) / [CLAUDE.md](CLAUDE.md) | Regras para agentes de desenvolvimento |
| [CHANGELOG.md](CHANGELOG.md) | Histórico |
