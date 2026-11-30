"use client";
import { createClient } from "@/lib/supabase/client";
import { pdfCoverAndPages } from "@/lib/pdf-cover";
import { setCover } from "@/app/admin/materiais/actions";

/** Após enviar o PDF principal: gera capa + nº de páginas e grava no material. Falhas não bloqueiam o upload. */
export async function autoCover(materialId: string, pdf: File, keepCover: boolean) {
  try {
    const { cover, pages } = await pdfCoverAndPages(pdf);
    let url: string | null = null;
    if (cover && !keepCover) {
      const supabase = createClient();
      const path = `${materialId}/auto-${Date.now()}.webp`;
      const { error } = await supabase.storage.from("material-covers").upload(path, cover, { contentType: "image/webp" });
      if (!error) url = supabase.storage.from("material-covers").getPublicUrl(path).data.publicUrl;
    }
    await setCover(materialId, url, pages);
    return { pages, cover: !!url };
  } catch {
    return null;
  }
}
