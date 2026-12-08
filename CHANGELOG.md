# Changelog
## 0.10.0 — 2026-12-08 (acervo: pacote 1º ano · fevereiro)
- 180 atividades importadas (9 matérias × 20), cada uma com 3 versões de impressão (colorida, preto e branco, para colorir), guia do professor individual e miniatura real.
- Migration 011: Tecnologias para Aprendizagem; código editorial único; objetivo curricular com link para o Currículo da Cidade; versão "para colorir".
- Página do material: baixar ou imprimir cada versão; guia separado da folha do aluno.
- Acervo ordena pacotes pela sequência do código; busca por código.
- `scripts/import-pacote.mjs` (idempotente, retoma importações interrompidas) e `scripts/validar-pacote.mjs`.
- Validação compara o conteúdo dos PDFs ignorando só as datas de metadado; importador grava as datas do PDF de origem (arquivos reprodutíveis). E2E atualizado para os botões "Colorida"/"Preto e branco" (39/39 em produção).
- Testes de banco 49/49 (novos: versão para colorir respeita o ano; papel de arquivo inválido recusado).
## 0.9.1 — 2026-12-07 (admin simples)
- Envio de material em uma tela (`/admin/materiais/novo`): PDF, anos (um ou vários), disciplina, mês, categoria; publicar agora, agendar ou rascunho. Um material por ano, capa automática.
- "Publicar agora" na página do material; envio em lote com opção de publicar.
- Visão geral: botão "Enviar material" e quadro ano × disciplina com materiais publicados (lacunas em laranja).
- Lista de conteúdos filtra por ano e disciplina. Formulário detalhado em `/admin/materiais/novo/completo`.
- E2E 39/39 (novo: envio para 2 anos, acesso só do ano certo).
## 0.9.0 — 2026-12-07 (lançamento)
- Cobrança real ligada (`billing.charge_real_payments=true`) após Pix real de R$ 1,00 confirmado de ponta a ponta; plano de teste `teste-1-real` desativado (migration 010).
- Desempenho: funções da Vercel em São Paulo (`gru1`, mesma região do banco); middleware não consulta o Supabase para visitantes sem sessão; consultas da sessão/layout em paralelo; landing estática (cache de 5 min).
- Landing page 02 (compacta) ativa em `/`; Landing page 01 (completa) guardada em `/landing/01` (fora do Google).
- Início do professor enxuto: boas-vindas, disciplinas, novidades e atalhos (favoritos, histórico, datas e avisos seguem em suas telas).
- Telas de lista mostram carregamento imediato.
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
