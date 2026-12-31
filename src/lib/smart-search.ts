/**
 * Busca por pedido ("preciso de atividades de continhas") — SÓ O ENCAIXE, DESLIGADO.
 *
 * Hoje a busca compara palavras (src/lib/search.ts). Quando houver um serviço que entenda o pedido, basta
 * escrever uma implementação de ActivityMatcher e colocá-la em `matcher`: a busca do Início, a da página
 * Buscar e a da barra lateral passam a usá-la, sem mudar nenhuma tela. Passo a passo e cuidados: docs/BUSCA-POR-PEDIDO.md.
 */
export type ActivityRequest = {
  /** O que a professora escreveu, sem nome dela nem dados de alunos. */
  text: string;
  gradeIds: string[];
  limit: number;
};
export type ActivityMatch = { materialId: string; score: number };

export interface ActivityMatcher {
  /** Devolve apenas atividades que já existem no acervo, da mais parecida para a menos parecida. */
  find(request: ActivityRequest): Promise<ActivityMatch[]>;
}

export const matcher: ActivityMatcher | null = null;
