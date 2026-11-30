import { PDFDocument, StandardFonts, rgb } from "pdf-lib";

export type WatermarkInfo = {
  holder: string;        // nome abreviado/configurável (pode ser vazio)
  licenseCode: string;   // PP-000000
  downloadCode: string;  // D-XXXX-XXXX
  date: string;          // dd/mm/aaaa
};

export function footerText(w: WatermarkInfo) {
  const who = w.holder ? `${w.holder} · ` : "";
  return `Material licenciado individualmente — ${who}${w.licenseCode} · ${w.downloadCode} · ${w.date}. Uso pedagógico pessoal. Redistribuição proibida.`;
}

/**
 * Carimba discretamente cada página (rodapé, 6.5pt, cinza) e grava metadados.
 * Não altera o conteúdo pedagógico. Mantém a margem inferior livre de 14pt.
 */
export async function personalizePdf(original: Uint8Array, w: WatermarkInfo): Promise<Uint8Array> {
  const pdf = await PDFDocument.load(original, { updateMetadata: false });
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const text = footerText(w);
  const size = 6.5;
  for (const page of pdf.getPages()) {
    const { width } = page.getSize();
    let t = text;
    // garante que caiba na largura da página
    while (font.widthOfTextAtSize(t, size) > width - 40 && t.length > 20) t = t.slice(0, -2);
    const tw = font.widthOfTextAtSize(t, size);
    page.drawText(t, { x: (width - tw) / 2, y: 8, size, font, color: rgb(0.45, 0.47, 0.52) });
  }
  pdf.setTitle(pdf.getTitle() ?? "ProntoProfe");
  pdf.setProducer("ProntoProfe");
  pdf.setSubject(`Licença ${w.licenseCode} · ${w.downloadCode}`);
  pdf.setKeywords(["ProntoProfe", w.licenseCode, w.downloadCode]);
  return pdf.save();
}
