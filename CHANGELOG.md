# Changelog
## 0.7.0 — 2026-12-05 (homologação técnica)
- Webhook Asaas: lógica isolada e testada; falha de gravação → HTTP 500 sem marcar processado (Asaas reenvia); eventos fora de ordem não regridem a assinatura; localização pela referência externa; motivo de eventos ignorados registrado.
- Cron expira também assinaturas em atraso além da carência e registra falhas.
- Migration 008: `setting()` não é mais executável por clientes.
- Vercel: `NEXT_PUBLIC_SITE_URL` corrigida (estava com placeholder).
- Testes: ciclo de cobrança, upload real no Storage privado, permissões de editor, assinatura vencida, limite de 2 anos; script de limpeza de dados de teste.

## 0.6.0 — 2026-11-30
- Relatórios: banco de frases pedagógicas por eixo (toque para adicionar, texto editável), 5 modelos por bimestre, relatório da turma em sequência (até 45 estudantes, navegação e progresso de revisão), abas Observações / Documento.

## 0.5.0 — 2026-11-30
- Planejador: "Montar a semana em 1 clique" (distribui materiais autorizados do acervo pelos dias) e 5 modelos prontos.
- Busca global (materiais autorizados, planejamentos e relatórios).
- Tour de boas-vindas (3 passos) e botão "Instalar aplicativo" (Android) com instruções para iPhone.

## 0.4.0 — 2026-11-30
- Capa e nº de páginas gerados automaticamente a partir do PDF (no navegador, pdf.js), inclusive no upload em lote.
- CONTENT_GUIDE.md para a equipe de conteúdo.

## 0.3.0 — 2026-11-30
- Upload de capa (pré-visualização) no admin, bucket público `material-covers`.
- Cabeçalhos com ícone; planejador e relatórios em cards; calendário do planejador com cores por tipo; KPIs do admin.

## 0.2.0 — 2026-11-30
- Visual premium: ilustrações próprias (SVG), capas reais dos PDFs, landing com vitrine e linha do tempo, painel inicial redesenhado, página do material com pré-visualização, microinterações e carregamento.
- Next.js 15.5.29 (correção de segurança que bloqueava o deploy).

## 0.1.0 — 2026-11-30
- Fundação completa: schema, RLS, funções de negócio, seed, materiais demonstrativos.
- Landing, auth, onboarding, área do professor, ferramentas pedagógicas, admin.
- Download protegido com identificação individual; integração Asaas (homologação).
- PWA; documentação; testes unitários, de banco e E2E.
