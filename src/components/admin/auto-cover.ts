"use client";
import { createClient } from "@/lib/supabase/client";
import { pdfCoverAndPages } from "@/lib/pdf-cover";
import { previewExt } from "@/lib/preview-stamp";
import { setCover } from "@/app/admin/materiais/actions";

/** Após enviar o PDF principal: gera a prévia com marca d'água + nº de páginas e grava no material. Falhas não bloqueiam o upload. */
export async function autoCover(materialId: string, pdf: File, keepCover: boolean) {
  try {
    const { cover, pages } = await pdfCoverAndPages(pdf);
    let url: string | null = null;
    if (!keepCover) {
      const supabase = createClient();
      const path = `${materialId}/auto-${Date.now()}.${previewExt(cover)}`;
      const { error } = await supabase.storage.from("material-previews").upload(path, cover, { contentType: cover.type });
      if (!error) url = supabase.storage.from("material-previews").getPublicUrl(path).data.publicUrl;
    }
    await setCover(materialId, url, pages);
    return { pages, cover: !!url };
  } catch {
    return null;
  }
}
