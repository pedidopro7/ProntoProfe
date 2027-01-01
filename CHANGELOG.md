# Changelog
## 0.22.0 — 2027-01-01 (auditoria geral)
- **Pagamentos:** sem buraco de acesso entre a hora do vencimento e a rotina diária; conferência de reserva no Mercado Pago (diária e no botão "Já paguei") quando um aviso não chega; o plano pago define quantos anos ficam ativos; pagamento de assinatura cancelada com outra ativa vira chamado.
- **Assinatura:** cancelar funciona mesmo se o Mercado Pago já tiver cancelado; quem já pagou não lê mais "nenhuma cobrança foi feita" ao cancelar em atraso. Política cita a quantidade mensal de atividades.
- **Planejador:** "Montar semana" não repete a mesma folha em letra comum e maiúscula.
- **Painel:** falha ao salvar não aparece mais como sucesso; conta da equipe suspensa não grava; agendamento por dia, no horário de São Paulo; confirmação antes de excluir data; menu e topo ajustados no celular.
- **Ajuda:** mensagem recusada ou com falha avisa a professora.
- **Exclusão de conta:** o registro financeiro exigido em lei é guardado na auditoria, sem nome nem e-mail.
- **Planner 2027:** miniaturas leves (a página carregava cerca de 2 MB).
- Migration 033 (preparada, **não aplicada**): acesso, pagamento e permissões do visitante.

## 0.21.2 — 2026-12-31 (um ano por professor)
- Início: o professor vê só o ano dele; quem acumula cargo escolhe entre as duas turmas. A conta da equipe confere os outros anos em uma faixa própria, fora da folha.
- Migration 032 (aplicada em 31/12/2026): plano de um ano não ganha o segundo ano pelo perfil. Antes, em janeiro e fevereiro, bastava marcar "acúmulo".
- Mantido por decisão do responsável: em janeiro e fevereiro o professor troca de série sozinho, uma vez.
- Pedido de troca recusado pelo banco mostra o motivo no painel.

## 0.21.1 — 2026-12-31 (topo do Início)
- Topo em uma faixa curta: saudação com o primeiro nome, turma e folhinha com o dia. Quem tem mais de um ano circula o número (1º a 5º em uma linha só); o círculo responde na hora e a matéria já escolhida continua.
- Disciplinas viram pastas com uma folha real da disciplina aparecendo.
- Com 9 disciplinas, tablet e computador mostram duas fileiras de cinco.

## 0.21.0 — 2026-12-31 (atividades no centro)
- **Início novo:** folha com nome, turma e data; "Qual atividade você precisa hoje?"; disciplina, tipo (cruzadinha, caça-palavras, bingo…) ou data comemorativa; depois tema ou "Ver todas". Responde na hora e o "voltar" do celular desfaz um passo.
- **Limite mensal:** 10 atividades diferentes por professor, editável no painel, com exceção por professor. Repetir a mesma atividade, em qualquer versão, nunca conta de novo. Contador no Início e aviso na atividade. O limite aparece nos planos, nos Termos e nas dúvidas.
- **Prévias com marca d'água** em imagem (não é camada da tela). Botão em Configurações aplica nas 810 já existentes e fecha as imagens limpas.
- **Painel → Professores:** semana, mês, total, limite usado, disciplina preferida, último download, ranking por período, planilha; detalhe com 12 semanas, 12 meses, temas e versões.
- **Datas comemorativas:** 15 datas com cálculo próprio (Páscoa, Carnaval, Dia das Mães…); aparecem no Início 25 dias antes, com o nome, se houver folha para o ano.
- Temas em todas as atividades; filtros de tema e tipo no catálogo; tipo, tema e data nos formulários do painel.
- Menu: Início, Atividades, Buscar e Biblioteca; Planejador, Calendário e Relatórios em "Outras ferramentas".
- Encaixe para busca por pedido, desligado (`src/lib/smart-search.ts`, `docs/BUSCA-POR-PEDIDO.md`).
- Migration 031 (aplicada em 31/12/2026).
- `/fundadoras`: o limite mensal, igual ao dos outros planos, aparece na oferta e nas dúvidas.

## 0.20.0 — 2026-12-31 (auditoria: busca, prévias, painel e assinatura)
- **Corrigido:** "frações" trazia "Senha forte, senha fraca". A busca agora separa -ção/-ções de palavras parecidas, entende "3º ano" como filtro de ano e trata o código (M-03-01) como uma palavra só. Título com a palavra vem antes.
- **Corrigido:** conta da equipe, sem ano nem rede, via painel vazio, busca por disciplina sem resultado, perfil em branco e calendário sem Natal. Agora enxerga todos os anos e todas as datas.
- **Corrigido:** "Ampliar" abria achatado enquanto a imagem carregava. Agora reserva o espaço da folha e tem "Aumentar a letra". Capa que não carrega mostra aviso.
- Cartões com ano, páginas, duração e código; páginas numeradas; ordem A a Z; quantidade em letra maiúscula explicada na contagem.
- Início: "Baixados por último" e aviso de fim do acesso (só para quem não renova sozinho).
- Assinatura mostra o plano atual também para conta gratuita; dúvidas frequentes em Assinatura e em Ajuda (antes "Atendimento").
- Página inicial deixa de prometer avaliações e jogos. Migration 030 troca o mesmo item no plano (aplicada em 31/12/2026).
- "1 não lida" no singular; saudação da madrugada; licença mascarada na página da atividade.

## 0.19.1 — 2026-12-31 (busca enquanto digita)
- Início: até 5 atividades aparecem abaixo do campo enquanto se digita, sem sair da tela (`GET /api/busca`, exige login, RLS).
- Página Buscar e busca lateral do computador atualizam sozinhas após uma pausa curta; Enter continua valendo.

## 0.19.0 — 2026-12-31 (rodada de design, facilidade de uso e celular)
- **Corrigido:** tocar em disciplina, mês ou aba às vezes não mudava a tela (cerca de 40% dos toques em teste local; já existia antes). Causa: `loading.tsx` com troca só de parâmetros no Next 15.5. Agora há uma barra fina de carregamento no topo.
- **Corrigido:** busca ignora acento, maiúscula e plural ("fabula" encontra "Fábulas").
- Navegação: 6 itens no computador, 5 no celular com menu "Mais"; Avaliações e Jogos viram abas de Atividades.
- Início com busca, atalhos e disciplinas; baixar e favoritar direto no cartão; filtros valem na hora; folha repetida em letra maiúscula fica atrás do filtro "Tipo de letra".
- Atividade: botões de baixar logo após a prévia, "Como aplicar" em blocos, pasta criada na hora, "Planejar aula" já leva a atividade.
- Planejador: montar a semana pede só a data; o plano pronto lista as atividades para baixar; formulário curto com "Mais detalhes". Término antes do início é recusado.
- Relatórios: 4 campos principais e os demais recolhidos; "Imprimir / PDF" logo após revisar.
- Primeiro acesso em uma tela (eram 4 passos). Cupom, senha, aparelhos e LGPD recolhidos.
- Formulários não apagam o que foi digitado quando há erro; excluir pede confirmação; senha pode ser mostrada.
- Contraste dos botões laranja corrigido (texto azul-marinho); alvos de toque de 44 px em celular e tablet; letras de no mínimo 12 px.

## 0.18.0 — 2026-12-31 (cupons, desempenho e segurança)
- Cupons (migration 029): número de pagamentos com desconto, limite de usos sem estouro, usos por professor e planos aceitos. Cupom por tempo limitado vale só no Pix.
- Limites de login e cadastro folgados por IP (escola com internet compartilhada) e firmes por e-mail.
- Área logada com menos idas ao servidor; `/amostras` passa a ser estática.
- Next 15.5.31, sharp 0.35.6, vitest 4: `npm audit` sem avisos.
- WhatsApp de atendimento em `/contato`.
- Currículo: 101 objetivos oficiais (SME-SP, 2ª edição, 2019) cadastrados com página e ligados às 180 atividades de fevereiro do 1º ano. A página do material mostra o texto do objetivo.
- Currículo: códigos do pacote geral (1º ao 5º ano) trocados pelos conferidos no PDF oficial, com link e página, nas duas versões de letra: 397 atividades com código, 53 sem.

## 0.17.0 — 2026-12-30 (liberação das fundadoras)
- Admin → Fundadoras: registrar compra, limite de 50 vagas, convite no WhatsApp, liberação automática pelo e-mail confirmado, cancelamento e CSV (migration 028).
- Acesso de 01/02/2027 a 01/02/2028, um ano escolar, sem cobrança automática. Assinatura com início futuro deixa de liberar acesso antes da data.
- `/fundadoras`: textos originais de letra, desconto e guia restaurados a pedido do responsável; lista de preço informa um ano escolar.

## 0.16.0 — 2026-12-30 (landing da oferta fundadora)
- `/fundadoras`: página estática do responsável, conversão por WhatsApp. Textos ajustados ao que o sistema oferece (tipo de letra, guia do 5º ano, preço total no cartão).

## 0.15.0 — 2026-12-28 (pesquisa após o pedido do planner)
- Três perguntas opcionais, salvas uma a uma (migration 027); preço lido de `plans`; resumo e respostas em Admin → Planner 2027 e no CSV.
- Privacidade 2026-12-v3 cita a pesquisa.

## 0.14.1 — 2026-12-28 (capas e privacidade)
- Planner 2027: 6 capas novas (11 no total) e letra da turma opcional (migration 026); Admin ganha exclusão de pedido.
- Política de Privacidade 2026-12-v2, com seção sobre o planner.
- Exportações CSV do admin buscam em páginas (antes paravam em 1000 linhas).

## 0.14.0 — 2026-12-28 (landing do Planner 2027)
- Landing `/planner2027` (arquivo do responsável; imagens separadas do HTML) com formulário ligado ao banco (migration 025), validação no servidor, limite de envios e campo contra robôs.
- Admin → Planner 2027: pedidos, WhatsApp, marcar como enviado e CSV. O planner é preparado e enviado manualmente.

## Conteúdo — 2026-12-28 (pacote geral, 1º ao 5º ano)
- 630 cadastros (450 atividades distintas; 4º e 5º também em letra maiúscula) importados e **publicados por autorização do responsável**; revisão registrada como feita fora da plataforma (declaração do responsável, sem checklist). Detalhes: `docs/IMPORTACAO-1-AO-5-ANO-GERAL.md`.
- Novos scripts: `preparar-pacote-geral.mjs`, `enxugar-pdf.py`, `otimizar-pdf.py` (sem perda, −24%), `importar-pacote-geral.mjs`, `reenviar-pdfs.mjs`.
- Material sem mês de referência vale para qualquer mês no filtro, no início e em "Montar semana" (que agora alterna as disciplinas).

## 0.13.0 — 2026-12-11 (cobertura curricular, downloads, índices)
- **Cobertura curricular** (`/admin/cobertura`, migration 022): matriz ano × disciplina × mês com publicados, revisados, em produção, códigos curriculares distintos e formatos; lacunas marcadas por texto; cada célula abre a lista filtrada (novo filtro por mês em Conteúdos). A visão geral passa a usar o mesmo agregado (sem o corte de 1000 linhas).
- **Possíveis duplicatas** (`/admin/revisao?fila=duplicatas`, migration 023): mesmo PDF (impressão digital SHA-256 gravada no envio e na importação; 180 arquivos atuais preenchidos) ou mesmo título no mesmo ano e disciplina, lado a lado; a equipe decide — nada é arquivado automaticamente.
- **Download**: se o arquivo não puder ser preparado, o registro é desfeito (a cota volta) e o motivo vai para o log; PDF limitado a 4 MB no envio (limite de resposta da Vercel).
- **Índices** (migration 021) para métricas, acervo e limpeza diária.
- E2E: espera a server action do calendário antes de navegar (falha intermitente do teste em produção).

## 0.12.0 — 2026-12-11 (Fase 2: gratuito × assinante configurável, auditoria independente, cobrança)
- **Gratuito × assinante sem mexer no código** (migration 018): Admin → Configurações → "Gratuito × assinante" define planejamentos/mês e relatórios/mês da conta gratuita, se "Montar semana", "relatórios da turma em lote" e compromissos pessoais são livres. A regra vale no banco (gatilhos); a interface mostra "Conta gratuita: X de Y" e bloqueios com link para os planos. Assinantes e equipe não são afetados. Valores iniciais (propostos, editáveis): 3 planejamentos e 2 relatórios por mês; montar semana e lote só para assinantes; agenda pessoal livre.
- **Auditoria independente** (migration 019): editor não sobrescreve PDF aprovado no Storage nem altera material aprovado por UPDATE direto; material arquivado só volta ao acervo com nova revisão; avisos só pelo admin; conta da equipe suspensa perde os poderes; histórico de status volta a ser gravado.
- **Cobrança** (migration 020): pagamento aprovado em assinatura expirada reativa o acesso (ou abre chamado se houver outra assinatura ativa) — antes o professor pagava e ficava sem acesso; estorno desconta um ciclo em vez de cancelar tudo. Checkout não sobrescreve assinatura recém-paga; rotina diária de Pix ordenada, sem chamadas desnecessárias e com orçamento de tempo.
- Início e perfil sem série não geram mais erro no banco.
- Registro completo em `AUDITORIA.md` (seção de 11/12) com o que foi corrigido e o que segue pendente.
## 0.11.0 — 2026-12-10 (qualidade: revisão pedagógica, segurança, desempenho) — branch `claude/intensivo-qualidade`, não publicada
- **Revisão pedagógica obrigatória** (migration 013): nenhum material é aprovado só por ter sido gerado/importado. Checklist de 8 critérios (enunciados, faixa etária, alinhamento curricular, ortografia, diagramação, imagens, espaço para respostas, resolvível) + formato didático; aprovar exige todos os itens; "pedir correções" exige descrição e tira do acervo. Tela `/admin/revisao` com filas (aguardando, em correção, publicados sem revisão) e painel de diversidade por blocos de 10. Importador e envio em lote mandam para a revisão (o `--publicar` do importador foi desativado).
- **Segurança** (migration 014 + código): editor não troca PDF nem tira do ar material aprovado/publicado; métricas financeiras só para admin; papel verificado no servidor em todas as ações administrativas; limite de tentativas em login, cadastro, recuperação de senha e chamados; redirecionamento pós-login só para caminhos internos; webhook do Mercado Pago confere o id do corpo com o assinado; exportação CSV protegida contra fórmulas; links de avisos só internos; e-mail do chamado vem da conta; lock por usuário no limite de downloads; checkout recusa plano não público; auditoria via função.
- **Desempenho do banco** (migration 012): 24 políticas RLS avaliadas uma vez por consulta; 19 índices de chaves estrangeiras.
- **Calendário**: datas fixas repetem todo ano (migration 016); "hoje" calculado no fuso de São Paulo em calendário, planejador e início.
- **Professor**: início não promete materiais que não existem; botões "Baixar atividade/avaliação/jogo"; título da aba com o nome do material; salvar em pasta exige escolher a pasta; dispositivos legíveis no perfil; páginas 404 e de erro em português.
- **Contato**: placeholders removidos; e-mail/WhatsApp vêm de `app_settings.contact` (migration 015) — preencher no Admin → Configurações.
- **Cupom** (migration 017): uso contado quando o pagamento ativa a assinatura (não ao abrir o checkout); cupom expirado/esgotado recusado com mensagem.
- Calendário no celular: marcadores no mês + lista abaixo; clique em evento confiável (corrige falha intermitente de navegação). Tour salvo na conta. E2E limpa os próprios dados.
- Desempenho: middleware valida a sessão localmente (`getClaims`, chave ES256) em vez de consultar o servidor de Auth a cada requisição — páginas logadas ~25–55% mais rápidas na medição local.
- Testes: banco 68/68 (+cupom 3/3), unitários 32/32, E2E 40/40.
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
