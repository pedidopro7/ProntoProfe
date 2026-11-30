/** Modelos de planejamento: estruturas pedagógicas genéricas (o professor ajusta conteúdo e objetivos). */
export type PlanTemplate = {
  id: string; name: string; description: string; plan_type: "daily" | "weekly" | "monthly" | "bimonthly" | "custom";
  lesson_count?: number; lesson_minutes?: number;
  content: string; methodology: string; resources: string; assessment: string;
};

export const PLAN_TEMPLATES: PlanTemplate[] = [
  {
    id: "sequencia-semanal", name: "Sequência semanal", plan_type: "weekly", lesson_count: 5, lesson_minutes: 50,
    description: "Uma semana com introdução, prática, aprofundamento e fechamento.",
    content: "Segunda: introdução do tema e levantamento de conhecimentos prévios.\nTerça: atividade guiada.\nQuarta: prática em duplas.\nQuinta: aprofundamento / desafio.\nSexta: retomada e registro do que foi aprendido.",
    methodology: "Roda de conversa inicial; atividade guiada com modelo coletivo; prática em duplas; socialização ao final de cada aula.",
    resources: "Atividades impressas do ProntoProfe, lousa, materiais manipuláveis quando aplicável.",
    assessment: "Observação durante as atividades e registro breve por aluno ao final da semana.",
  },
  {
    id: "alfabetizacao", name: "Semana de alfabetização", plan_type: "weekly", lesson_count: 5, lesson_minutes: 60,
    description: "Leitura, escrita e consciência fonológica em rotina diária.",
    content: "Leitura compartilhada diária.\nAtividades de consciência fonológica (rimas, sílabas, sons iniciais).\nEscrita espontânea e reescrita coletiva.\nJogo de alfabetização ao final da semana.",
    methodology: "Rotina fixa: leitura pelo professor → atividade de análise linguística → escrita com apoio. Agrupamentos por hipótese de escrita.",
    resources: "Textos de leitura, fichas de palavras, alfabeto móvel, jogos de alfabetização do acervo.",
    assessment: "Acompanhamento das hipóteses de escrita; registro de avanços no caderno de observação.",
  },
  {
    id: "matematica-sequencia", name: "Sequência de Matemática", plan_type: "weekly", lesson_count: 4, lesson_minutes: 50,
    description: "Do concreto ao registro: manipular, representar, resolver problemas.",
    content: "Aula 1: exploração com material concreto.\nAula 2: representação (desenho e registro numérico).\nAula 3: resolução de problemas.\nAula 4: jogo ou desafio para consolidar.",
    methodology: "Partir de situações-problema; socializar estratégias diferentes; sistematizar no quadro.",
    resources: "Material dourado/tampinhas, atividades e jogos do acervo.",
    assessment: "Análise das estratégias usadas nos problemas; atividade de verificação ao final.",
  },
  {
    id: "projeto-tematico", name: "Projeto temático", plan_type: "monthly", lesson_count: 8, lesson_minutes: 50,
    description: "Projeto interdisciplinar ligado a uma data ou tema do calendário.",
    content: "Etapa 1: apresentação do tema e perguntas da turma.\nEtapa 2: pesquisa e leitura sobre o tema.\nEtapa 3: produção (cartaz, maquete, texto coletivo).\nEtapa 4: apresentação para a escola ou famílias.",
    methodology: "Trabalho em grupos com papéis definidos; integração entre disciplinas; produto final compartilhado.",
    resources: "Atividades temáticas do acervo, materiais de arte, livros da biblioteca da escola.",
    assessment: "Participação nas etapas, qualidade do produto final e autoavaliação da turma.",
  },
  {
    id: "avaliacao-diagnostica", name: "Diagnóstico de início de bimestre", plan_type: "bimonthly", lesson_count: 3, lesson_minutes: 50,
    description: "Aplicar avaliações diagnósticas e planejar as intervenções.",
    content: "Aplicação das avaliações diagnósticas (Língua Portuguesa e Matemática).\nCorreção e mapeamento da turma.\nDefinição de agrupamentos e intervenções para o bimestre.",
    methodology: "Aplicação individual; correção com gabarito; quadro-síntese da turma.",
    resources: "Avaliações diagnósticas e gabaritos do ProntoProfe.",
    assessment: "Quadro-síntese por aluno com os pontos a desenvolver.",
  },
];
