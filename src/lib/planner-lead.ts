import { z } from "zod";

export const CAPAS = {
  professora: "Professora 1", "prof-2-cacheada": "Professora 2 (cacheada)", "prof-3-loira": "Professora 3 (loira)", "prof-4-lousa": "Professora 4 (lousa)",
  "prof-5-leitura": "Professora 5 (leitura)", "prof-6-trancas": "Professora 6 (tranças)", "prof-7-black-power": "Professora 7 (black power)",
  lousa: "Lousa", doodles: "Doodles", floral: "Floral", arcoiris: "Arco-íris",
} as const;
export const SERIES = ["1º ano", "2º ano", "3º ano", "4º ano", "5º ano", "Ainda não sei"] as const;

/** Telefone brasileiro só com DDD + número; aceita +55 e pontuação. */
export function normalizaWhatsapp(v: string) {
  const d = v.replace(/\D/g, "").replace(/^0+/, "");
  return d.length > 11 && d.startsWith("55") ? d.slice(2) : d;
}

export const leadSchema = z.object({
  capa: z.enum(Object.keys(CAPAS) as [keyof typeof CAPAS], { error: "Escolha a capa do planner." }),
  nome: z.string({ error: "Informe seu nome." }).trim().min(2, "Informe seu nome.").max(80, "Use um nome com até 80 letras."),
  serie_2027: z.enum(SERIES, { error: "Selecione a série." }),
  turma: z.string().regex(/^[A-Z]?$/, "Escolha a letra da turma.").optional().transform((v) => v || null),
  whatsapp: z.string({ error: "Informe o WhatsApp com DDD." }).transform(normalizaWhatsapp).pipe(z.string().regex(/^[1-9][0-9]{9,10}$/, "Informe o WhatsApp com DDD.")),
  email: z.string({ error: "Informe um e-mail válido." }).trim().toLowerCase().max(254).pipe(z.email("Informe um e-mail válido.")),
  aceite_contato: z.literal("on", { error: "Marque o aceite de contato para receber o planner." }).transform(() => true),
  aceite_novidades: z.string().optional().transform((v) => v === "on"),
  origem: z.string().trim().max(120).optional().catch(undefined).transform((v) => v || null),
});

export const pesquisaSchema = z.object({
  id: z.uuid("Pedido inválido."),
  pagaria: z.boolean("Escolha sim ou não."),
  preco: z.boolean().nullish(),
  dificuldade: z.string().trim().max(500, "Use até 500 letras.").nullish(),
});
