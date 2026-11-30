/**
 * Banco de frases pedagógicas — ponto de partida editável, nunca texto final automático.
 * Linguagem descritiva e observável, sem diagnósticos clínicos/psicológicos e sem juízo de valor.
 * O professor escolhe apenas o que corresponde ao que observou e ajusta.
 */
export type PhraseField = "advances" | "difficulties" | "participation" | "socialDevelopment" | "interventions" | "nextSteps" | "familyNotes";
export type PhraseGroup = { axis: string; field: PhraseField; phrases: string[] };

export const PHRASES: PhraseGroup[] = [
  // ---------- Avanços ----------
  { axis: "Leitura", field: "advances", phrases: [
    "reconhece as letras do alfabeto e seus nomes",
    "lê palavras simples com autonomia",
    "lê frases curtas compreendendo seu sentido",
    "localiza informações explícitas em textos curtos",
    "lê textos com fluência adequada ao período",
    "antecipa o conteúdo do texto a partir do título e das imagens",
  ] },
  { axis: "Escrita", field: "advances", phrases: [
    "escreve o próprio nome sem apoio",
    "escreve palavras com correspondência entre sons e letras",
    "produz frases com sentido completo",
    "produz pequenos textos com começo, meio e fim",
    "utiliza letra maiúscula no início das frases",
    "revisa o próprio texto quando orientado(a)",
  ] },
  { axis: "Oralidade", field: "advances", phrases: [
    "expressa ideias com clareza nas rodas de conversa",
    "reconta histórias respeitando a sequência dos fatos",
    "formula perguntas pertinentes ao tema estudado",
  ] },
  { axis: "Matemática", field: "advances", phrases: [
    "conta, lê e escreve números do campo numérico trabalhado no período",
    "compreende o valor posicional (dezenas e unidades)",
    "resolve situações-problema de adição utilizando estratégias próprias",
    "resolve situações-problema de subtração com apoio de material concreto",
    "reconhece figuras geométricas planas e suas características",
    "compara quantidades e organiza números em ordem crescente e decrescente",
  ] },
  { axis: "Ciências, História e Geografia", field: "advances", phrases: [
    "relaciona o conteúdo estudado a situações do seu cotidiano",
    "registra observações por meio de desenhos e pequenos textos",
    "demonstra curiosidade e interesse pelos temas investigados",
  ] },
  // ---------- Em desenvolvimento ----------
  { axis: "Leitura", field: "difficulties", phrases: [
    "está consolidando a leitura de palavras com sílabas complexas",
    "ainda precisa de apoio para compreender textos mais longos",
    "está desenvolvendo a fluência na leitura em voz alta",
  ] },
  { axis: "Escrita", field: "difficulties", phrases: [
    "está avançando na segmentação das palavras na frase",
    "ainda omite ou troca algumas letras na escrita espontânea",
    "precisa de apoio para organizar as ideias em parágrafos",
    "está desenvolvendo o uso da pontuação",
  ] },
  { axis: "Matemática", field: "difficulties", phrases: [
    "ainda utiliza a contagem um a um em situações de cálculo",
    "precisa de apoio para interpretar o enunciado de situações-problema",
    "está consolidando a escrita de números maiores",
    "está desenvolvendo estratégias de cálculo mental",
  ] },
  { axis: "Organização e autonomia", field: "difficulties", phrases: [
    "está desenvolvendo a organização dos materiais e do caderno",
    "precisa de mediação para concluir as atividades no tempo proposto",
    "está aprendendo a pedir ajuda quando encontra dificuldades",
  ] },
  // ---------- Participação ----------
  { axis: "Participação", field: "participation", phrases: [
    "participa ativamente das atividades propostas",
    "contribui nas discussões coletivas com comentários pertinentes",
    "realiza as atividades com empenho e cuidado",
    "participa com mais segurança quando trabalha em pequenos grupos",
    "tem demonstrado maior envolvimento ao longo do período",
  ] },
  // ---------- Convivência ----------
  { axis: "Convivência", field: "socialDevelopment", phrases: [
    "relaciona-se de forma respeitosa com colegas e adultos",
    "colabora com os colegas nas atividades em grupo",
    "respeita os combinados da turma",
    "está aprendendo a esperar a vez de falar",
    "está desenvolvendo estratégias para resolver conflitos por meio do diálogo",
  ] },
  // ---------- Intervenções ----------
  { axis: "Intervenções", field: "interventions", phrases: [
    "foram propostas atividades em duplas produtivas",
    "foi oferecido apoio individualizado durante as atividades de leitura",
    "foram utilizados materiais concretos nas atividades de matemática",
    "foram realizadas atividades de reescrita com acompanhamento",
    "foram retomados os conteúdos com jogos pedagógicos",
  ] },
  // ---------- Próximos passos ----------
  { axis: "Próximos passos", field: "nextSteps", phrases: [
    "continuar ampliando as práticas de leitura diária",
    "propor produções escritas com revisão orientada",
    "ampliar o repertório de estratégias para resolver situações-problema",
    "incentivar a autonomia na organização das tarefas",
    "manter o acompanhamento próximo no próximo período",
  ] },
  // ---------- Família ----------
  { axis: "Família", field: "familyNotes", phrases: [
    "incentivar a leitura em casa, ao menos alguns minutos por dia",
    "conversar com a criança sobre o que aprendeu na escola",
    "acompanhar a rotina de tarefas de casa",
    "valorizar os avanços e o esforço da criança",
  ] },
];

export function phrasesFor(field: PhraseField) {
  return PHRASES.filter((g) => g.field === field);
}

/** Modelos de relatório: estrutura inicial por momento do ano (o professor completa as observações). */
export const REPORT_MODELS = [
  { id: "bim1", name: "1º bimestre — adaptação e diagnóstico", report_type: "bimestral", period: "1º bimestre",
    context: "No primeiro bimestre, o trabalho priorizou a adaptação à rotina escolar, a construção dos combinados da turma e a avaliação diagnóstica das aprendizagens." },
  { id: "bim2", name: "2º bimestre — consolidação", report_type: "bimestral", period: "2º bimestre",
    context: "No segundo bimestre, foram desenvolvidas atividades para consolidar as aprendizagens iniciadas e ampliar a autonomia nas propostas de leitura, escrita e matemática." },
  { id: "bim3", name: "3º bimestre — ampliação", report_type: "bimestral", period: "3º bimestre",
    context: "No terceiro bimestre, o trabalho buscou ampliar as aprendizagens, com propostas de maior complexidade e projetos envolvendo diferentes componentes curriculares." },
  { id: "bim4", name: "4º bimestre — síntese do ano", report_type: "bimestral", period: "4º bimestre",
    context: "No quarto bimestre, foram retomadas as aprendizagens do ano, com atividades de revisão e registro dos avanços alcançados ao longo do período letivo." },
  { id: "parecer", name: "Parecer descritivo (geral)", report_type: "parecer-individual", period: "",
    context: "Este parecer descreve o percurso de aprendizagem observado no período, a partir das atividades realizadas em sala." },
] as const;
