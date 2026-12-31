export type InstructionBlock = { label: string | null; text: string };

/**
 * Separa o "Como aplicar" em blocos (Materiais, Mediação, Gabarito…) para leitura rápida.
 * O texto do guia não muda; só deixa de mostrar a anotação interna "Objetivo informado no guia".
 */
export function parseInstructions(raw: string): InstructionBlock[] {
  const out: InstructionBlock[] = [];
  for (const line of raw.split(/\r?\n/).map((l) => l.trim()).filter(Boolean)) {
    if (/^Objetivo informado no guia/i.test(line)) continue;
    const m = line.match(/^(\p{Lu}[^:.!?]{2,70}):\s*(.*)$/u);
    if (m) out.push({ label: m[1], text: m[2] });
    else if (out.length) { const last = out[out.length - 1]; last.text = last.text ? `${last.text}\n${line}` : line; }
    else out.push({ label: null, text: line });
  }
  return out.filter((b) => b.text);
}
