export const BRAND = {
  name: "ProntoProfe",
  slogan: "Sua aula pronta. Seu tempo de volta.",
  navy: "#0B2D5B",
  orange: "#FF7A00",
  softOrange: "#FFF2E5",
};

export const KIND_LABEL = { activity: "Atividade", assessment: "Avaliação", game: "Jogo" } as const;
export const KIND_ROUTE = { activity: "atividades", assessment: "avaliacoes", game: "jogos" } as const;
export type MaterialKind = keyof typeof KIND_LABEL;

export const MONTHS = ["Janeiro","Fevereiro","Março","Abril","Maio","Junho","Julho","Agosto","Setembro","Outubro","Novembro","Dezembro"];

export const ASSESSMENT_CATEGORIES = [
  ["diagnostica","Diagnóstica"],["mensal","Mensal"],["bimestral","Bimestral"],["revisao","Revisão"],
  ["sondagem","Sondagem"],["recuperacao","Recuperação"],["reforco","Reforço escolar"],
] as const;

/** Tipo da atividade (materials.category): é como a professora procura quando ainda não pensou na disciplina.
 *  A ordem é a da tela de início; tipo sem nenhuma folha no ano não aparece. */
export const ACTIVITY_TYPES = [
  ["cruzadinha","Cruzadinha"],["caca-palavras","Caça-palavras"],["bingo","Bingo"],["recorte-cole","Recortar e colar"],["ligar","Ligar"],
  ["quadrinhos","Quadrinhos"],["experimento","Experimento"],["ordenar","Colocar em ordem"],["memoria","Jogo da memória"],["quebra-cabeca","Quebra-cabeça"],
] as const;
export const typeLabel = (v?: string | null) => [...ACTIVITY_TYPES, ...ASSESSMENT_CATEGORIES, ...GAME_CATEGORIES].find(([k]) => k === v)?.[1];

export const GAME_CATEGORIES = [
  ["caca-palavras","Caça-palavras"],["cruzadinha","Cruzadinha"],["bingo","Bingo"],["memoria","Jogo da memória"],
  ["alfabetizacao","Alfabetização"],["quebra-cabeca","Quebra-cabeça"],["desafio","Desafio matemático"],
  ["raciocinio","Raciocínio lógico"],["dinamica","Dinâmica"],["tematica","Atividade temática"],
] as const;

export const DIFFICULTY = { 1: "Fácil", 2: "Médio", 3: "Desafiador" } as const;

export const EDITORIAL_STATUS = {
  draft: "Rascunho", in_production: "Em produção", awaiting_review: "Aguardando revisão",
  awaiting_fix: "Aguardando correção", approved: "Aprovado", scheduled: "Agendado",
  published: "Publicado", archived: "Arquivado",
} as const;
export type EditorialStatus = keyof typeof EDITORIAL_STATUS;

export const PLAN_TYPES = { daily: "Diário", weekly: "Semanal", monthly: "Mensal", bimonthly: "Bimestral", custom: "Personalizado" } as const;

export const REPORT_TYPES = [
  ["parecer-individual","Parecer descritivo individual"],["bimestral","Relatório bimestral"],
  ["desenvolvimento","Relatório de desenvolvimento"],["aprendizagem","Relatório de aprendizagem"],
  ["coletivo","Relatório coletivo"],["acompanhamento","Relatório de acompanhamento"],
  ["dificuldades","Registro de dificuldades"],["intervencoes","Registro de intervenções pedagógicas"],
] as const;

export const SUB_STATUS = {
  trialing: "Em teste", pending: "Aguardando pagamento", active: "Ativa", past_due: "Pagamento em atraso",
  canceled: "Cancelada", expired: "Expirada",
} as const;

/** Checklist de revisão pedagógica — as chaves espelham public.review_criteria() no banco. */
export const REVIEW_CRITERIA = [
  ["enunciados", "Enunciados claros e coerentes"],
  ["faixa_etaria", "Adequado à faixa etária do ano"],
  ["alinhamento_curricular", "Alinhamento curricular verificável (código/objetivo conferidos)"],
  ["ortografia", "Ortografia e gramática corretas"],
  ["diagramacao", "Diagramação profissional e legível na impressão"],
  ["imagens", "Imagens coerentes com a atividade"],
  ["espaco_respostas", "Espaço adequado para as respostas"],
  ["resolvivel", "Questões realmente resolvíveis (conferido com o gabarito)"],
] as const;

/** Formato didático — usado para conferir diversidade a cada 10 atividades. */
export const ACTIVITY_FORMATS = {
  completar: "Completar lacunas", ligar_relacionar: "Ligar / relacionar", multipla_escolha: "Múltipla escolha",
  producao_escrita: "Produção escrita", leitura_interpretacao: "Leitura e interpretação", desenho_ilustracao: "Desenho / ilustração",
  recorte_colagem: "Recorte e colagem", calculo_problema: "Cálculo / situação-problema", tabela_grafico: "Tabela / gráfico",
  classificar_ordenar: "Classificar / ordenar", jogo_desafio: "Jogo / desafio", pesquisa_entrevista: "Pesquisa / entrevista",
  observacao_experimento: "Observação / experimento", movimento_corporal: "Movimento corporal", oralidade: "Oralidade",
} as const;
export type ActivityFormat = keyof typeof ACTIVITY_FORMATS;
