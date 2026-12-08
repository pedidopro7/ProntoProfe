# Importação — 1º ano · fevereiro (pacote B) — 08/12/2026

Origem: `ProntoProfe-180.zip` + `Indice.csv`. Destino: produção (`pronto-profe-nu.vercel.app`, Supabase `vllcgvjkzpttxypbvjhi`).

## Resultado
| Item | Resultado |
|---|---|
| Atividades cadastradas | **180** (códigos `PP-{LP,M,C,H,G,A,EF,LI,TPA}-01-02-B-01..20-V1`) |
| Por matéria | 20 em cada uma das 9 (LP, M, C→Ciências, H, G, A, EF, LI, TPA) |
| PDFs do aluno | **540** (colorida, preto e branco, para colorir), 1 página cada |
| Guias do professor | 180 (um por atividade, separado da folha do aluno) |
| Miniaturas | 180 (webp, 720 px, renderizadas da versão colorida) |
| Duplicidades | 0 códigos repetidos; 0 títulos repetidos na mesma matéria |
| Classificação | 1º ano, mês 2, ano letivo 2027, tipo atividade, publicada |
| Arquivos | todos presentes no Storage privado, abrem e têm 1 página; conteúdo idêntico ao gerado |

## Como foi feito
- **Separação por página** com cópia vetorial (pdf-lib `copyPages`): diagramação, ilustrações, fontes, código e logo preservados. O código impresso em cada página foi conferido contra o índice.
- **Guia do professor**: cada página tem 2 atividades. O recorte é feito pela posição do código no texto do PDF: cabeçalho + bloco da atividade + rodapé. O texto de preparação/respostas de cada recorte foi comparado ao CSV (180/180 iguais) e também gravado nas instruções do material.
- **Objetivo curricular**: código (ex.: `EF01LP01`) + link oficial do Currículo da Cidade com a página. Nenhuma descrição foi criada.
- **Permissões**: download só via `/api/download/[id]` → `register_download` (ano do professor + assinatura ativa + material visível); marca d'água com a licença; Storage privado.

## Mudanças no sistema
- Migration 011: disciplina Tecnologias para Aprendizagem; `materials.code` (único), `curriculum_code`, `curriculum_source_url/page`, `has_coloring_version`; arquivo `coloring`; `register_download` aceita a versão para colorir com as mesmas regras.
- Página do material: Colorida / Preto e branco / Para colorir, cada uma com **Baixar** e **Imprimir**; botão separado para o guia; selo do objetivo com link oficial.
- Admin: campo da versão para colorir, código visível e busca por código.
- Acervo ordena o pacote 01 → 20.

## Verificações em produção
- Filtros: cada matéria + fevereiro mostra 20; março mostra 0; busca por código encontra a atividade.
- Visualização, download das 4 versões (PDF válido, 1 página, marca d'água) e impressão (abre no navegador).
- Professor de outros anos: página 404, download 403, fora da busca. Visitante: redirecionado ao login.
- Testes: banco 49/49; E2E 39/39 em produção.

## Ocorrências
- Uma falha de rede no Storage interrompeu a 1ª rodada; o registro foi desfeito e 3 arquivos órfãos removidos. O importador ganhou novas tentativas e limpeza automática.
- Uma rodada parou no meio; o rascunho incompleto foi refeito. Nenhum material ficou duplicado.
- O acervo mostrava 20 → 01; corrigido (mesma data de publicação para o pacote + ordem pelo código).
- Língua Portuguesa do 1º ano mostra 21 itens: 1 material já existia antes do pacote (preservado).
- Espaço usado: ~240 MB no Storage (cada folha carrega suas fontes).
