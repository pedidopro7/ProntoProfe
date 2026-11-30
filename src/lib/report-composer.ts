/**
 * Organizador de relatórios pedagógicos — determinístico, sem serviços externos.
 * Usa SOMENTE as observações informadas pelo professor; não inventa fatos,
 * não produz diagnósticos clínicos/psicológicos.
 */
export type ReportInputs = {
  studentIdentifier?: string;
  className?: string;
  period?: string;
  context?: string;
  advances?: string;
  difficulties?: string;
  participation?: string;
  socialDevelopment?: string;
  interventions?: string;
  nextSteps?: string;
  familyNotes?: string;
  batch?: string;
  order?: number;
};

export type TextKey = Exclude<keyof ReportInputs, "batch" | "order">;
const SECTIONS: [TextKey, string][] = [
  ["context", "Contexto"],
  ["advances", "Avanços observados"],
  ["difficulties", "Aspectos em desenvolvimento"],
  ["participation", "Participação e envolvimento"],
  ["socialDevelopment", "Convivência e desenvolvimento socioemocional"],
  ["interventions", "Intervenções pedagógicas realizadas"],
  ["nextSteps", "Encaminhamentos e próximos passos"],
  ["familyNotes", "Orientações à família"],
];

const CLINICAL = /\b(tdah|autis|tea\b|dislexi|discalculi|transtorno|síndrome|sindrome|deficit de atenção|déficit de atenção|diagnóstic|laudo)/i;

export function clinicalTermsFound(inputs: ReportInputs) {
  return Object.values(inputs).some((v) => typeof v === "string" && CLINICAL.test(v));
}

function sentence(s: string) {
  const t = s.trim().replace(/\s+/g, " ");
  if (!t) return "";
  const c = t[0].toUpperCase() + t.slice(1);
  return /[.!?]$/.test(c) ? c : c + ".";
}

function paragraph(text: string) {
  return text.split(/\n+|;\s*/).map(sentence).filter(Boolean).join(" ");
}

export function composeReport(typeLabel: string, i: ReportInputs, collective = false) {
  const subject = collective ? "a turma" : i.studentIdentifier ? `o(a) estudante ${i.studentIdentifier}` : "o(a) estudante";
  const head = [
    typeLabel.toUpperCase(),
    [i.className && `Turma: ${i.className}`, i.period && `Período: ${i.period}`, !collective && i.studentIdentifier && `Estudante: ${i.studentIdentifier}`]
      .filter(Boolean).join(" · "),
  ].filter(Boolean).join("\n");

  const intro = `Este registro reúne as observações pedagógicas realizadas pelo(a) professor(a) sobre ${subject}${i.period ? ` durante ${i.period}` : ""}.`;
  const body = SECTIONS.filter(([k]) => (i[k] ?? "").trim())
    .map(([k, title]) => `${title}\n${paragraph(i[k]!)}`).join("\n\n");

  return `${head}\n\n${intro}\n\n${body || "(Preencha as observações para compor o documento.)"}`.trim();
}
