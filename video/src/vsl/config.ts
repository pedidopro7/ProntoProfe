/**
 * Configuração editorial da VSL do ProntoProfe — fonte única de verdade para tempos e textos.
 *
 * Os tempos abaixo são ESTIMADOS a partir do roteiro (leitura natural em pt-BR), porque a locução
 * definitiva ainda não foi entregue. Quando o arquivo chegar:
 *   1. salve-o em public/audio/ (ex.: public/audio/locucao-horizontal.mp3);
 *   2. informe o caminho na prop `voiceoverFile` da composição (Studio → painel de props);
 *   3. ajuste os `from`/`to` das legendas e, se preciso, a duração das cenas abaixo.
 */

export const FPS = 30;

/**
 * Frase do roteiro sobre renovação mensal do acervo.
 * PENDENTE de confirmação no briefing: mantenha `false` até a confirmação por escrito.
 * Com `true`, a frase entra na locução/legenda e a cena "Material de verdade" ganha 4 s.
 */
export const RENOVACAO_MENSAL_CONFIRMADA = false;

export const FRASE_RENOVACAO_MENSAL = "E, a cada mês, chegam novos materiais pro seu planejamento.";

/** CTA aprovado no briefing (o destino é configurado no botão da página de vendas). */
export const CTA_TEXTO = "Ver atividades do meu ano";

export type Cue = { from: number; to: number; text: string };

/** Durações das cenas da versão horizontal, em segundos. */
export const H_SCENES = {
  gancho: 7.3, // 0–7,3 s  Domingo à noite
  produto: 7.1, // 7,3–14,4 s  O produto entra (interface na tela a partir de 7,6 s)
  demo: 14.6, // 14,4–29 s  Ano → disciplina → atividade + 1ª questão
  material: RENOVACAO_MENSAL_CONFIRMADA ? 15.5 : 11.5, // Material de verdade
  beneficio: 15, // Benefício para o professor
  fechamento: 15.5, // Volta ao ano + logo + CTA
} as const;

export const hStart = (() => {
  const keys = Object.keys(H_SCENES) as (keyof typeof H_SCENES)[];
  const out = {} as Record<keyof typeof H_SCENES, number>;
  let acc = 0;
  for (const k of keys) {
    out[k] = acc;
    acc += H_SCENES[k];
  }
  return out;
})();

export const H_TOTAL_SECONDS = Object.values(H_SCENES).reduce((a, b) => a + b, 0);

/** Legendas (pt-BR, até duas linhas) — tempos absolutos em segundos, versão horizontal. */
export const H_CUES: Cue[] = [
  { from: 0.3, to: 1.6, text: "Domingo à noite." },
  { from: 1.6, to: 2.9, text: "Amanhã tem aula." },
  { from: 2.9, to: 5.0, text: "E você ainda tá com cinco abas abertas" },
  { from: 5.0, to: 7.1, text: "procurando uma atividade que faça sentido pra sua turma." },

  { from: hStart.produto + 0.3, to: hStart.produto + 2.7, text: "E se você pudesse começar a semana" },
  { from: hStart.produto + 2.7, to: hStart.produto + 5.3, text: "com essa parte do planejamento já encaminhada?" },

  { from: hStart.demo + 0.0, to: hStart.demo + 2.9, text: "No ProntoProfe, você escolhe o ano e a disciplina" },
  { from: hStart.demo + 2.9, to: hStart.demo + 6.2, text: "e encontra atividades alinhadas ao Currículo da Cidade de São Paulo," },
  { from: hStart.demo + 6.2, to: hStart.demo + 8.0, text: "do primeiro ao quinto ano." },

  { from: hStart.material + 0.3, to: hStart.material + 2.8, text: "Você abre a atividade, olha a proposta" },
  { from: hStart.material + 2.8, to: hStart.material + 6.8, text: "e decide se ela cabe no que a turma tá aprendendo agora." },
  ...(RENOVACAO_MENSAL_CONFIRMADA
    ? [{ from: hStart.material + 7.3, to: hStart.material + 11.3, text: FRASE_RENOVACAO_MENSAL }]
    : []),

  { from: hStart.beneficio + 0.4, to: hStart.beneficio + 3.2, text: "Com as atividades à mão, sobra mais tempo" },
  { from: hStart.beneficio + 3.2, to: hStart.beneficio + 6.3, text: "pra pensar em como começar a aula," },
  { from: hStart.beneficio + 6.3, to: hStart.beneficio + 8.6, text: "quem pode precisar de ajuda" },
  { from: hStart.beneficio + 8.6, to: hStart.beneficio + 11.2, text: "e o que você quer retomar com a turma." },

  { from: hStart.fechamento + 0.4, to: hStart.fechamento + 2.8, text: "Sua próxima aula pode começar por aqui." },
  { from: hStart.fechamento + 3.0, to: hStart.fechamento + 6.6, text: "Conheça o ProntoProfe e veja as atividades do seu ano." },
];

/** Corte vertical de 30 s. */
export const V_SCENES = { gancho: 7.3, fluxo: 6.7, questao: 10, cta: 6 } as const;
export const V_TOTAL_SECONDS = 30;
export const vStart = { gancho: 0, fluxo: 7.3, questao: 14, cta: 24 } as const;

export const V_CUES: Cue[] = [
  { from: 0.3, to: 1.6, text: "Domingo à noite." },
  { from: 1.6, to: 2.9, text: "Amanhã tem aula." },
  { from: 2.9, to: 5.0, text: "E você ainda tá com cinco abas abertas" },
  { from: 5.0, to: 7.1, text: "procurando uma atividade que faça sentido pra sua turma." },
  { from: 7.3, to: 10.2, text: "No ProntoProfe, você escolhe o ano e a disciplina" },
  { from: 10.2, to: 11.8, text: "e encontra atividades alinhadas" },
  { from: 11.8, to: 13.5, text: "ao Currículo da Cidade de São Paulo," },
  { from: 13.5, to: 15.3, text: "do primeiro ao quinto ano." },
  { from: 15.6, to: 18.1, text: "Você abre a atividade, olha a proposta" },
  { from: 18.1, to: 22.1, text: "e decide se ela cabe no que a turma tá aprendendo agora." },
  { from: 24.2, to: 26.6, text: "Sua próxima aula pode começar por aqui." },
  { from: 26.8, to: 29.8, text: "Conheça o ProntoProfe e veja as atividades do seu ano." },
];
