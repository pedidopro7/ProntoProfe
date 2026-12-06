# Changelog
## 0.8.2 — 2026-12-06 (VSL de lançamento — prévia)
- Novo projeto Remotion em `video/` com a VSL horizontal (1920×1080, 71 s), a prévia dos 15 s iniciais e o corte vertical de 30 s (1080×1920).
- Demonstração com capturas da interface do app (2º ano → Matemática → “Dezenas e unidades”) e aproximação da 1ª questão a partir do PDF do acervo.
- Legendas pt-BR, faixas editáveis para locução e trilha, CTA “Ver atividades do meu ano”; frase de renovação mensal desligada até confirmação.
- `video/` excluída do `tsconfig.json` e do ESLint do app.

## 0.8.1 — 2026-12-06 (homologação pré-lançamento)
- Corrige: "Aprovar" troca de série no admin recusava a solicitação.
- Cadastro: e-mail repetido com mensagem clara; link de confirmação aberto em outro aparelho orienta login.
- Assinatura: histórico de cobranças Pix com status; aviso ao cancelar assinatura pendente.
- Testes: cadastro do zero com e-mail real (mail.tm), jornada completa em produção, plano de acúmulo no simulador.

## 0.8.0 — 2026-12-05 (Mercado Pago)
- Asaas substituído pelo Mercado Pago: cartão recorrente (Assinaturas/preapproval) e Pix avulso por vencimento (Checkout Pro), link no painel do professor e geração automática pelo cron.
- Webhook com validação de `x-signature`, confirmação pela API e aplicação atômica/idempotente (`billing_apply_payment`); valor divergente não libera.
- Cliques repetidos e webhooks duplicados/simultâneos não duplicam cobranças nem renovações (índices únicos + chaves de idempotência).
- Cancelamento no cartão confirmado na API do MP antes de registrar; acesso mantido até o fim do período.
- Migration 009; testes: 12 unitários + 18 de integração (simulador da API do MP, navegador real, banco real).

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
