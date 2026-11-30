"use client";
/** Gera no navegador a capa (1ª página, baixa resolução) e conta as páginas de um PDF. Nada sai do navegador além da imagem. */
export async function pdfCoverAndPages(file: File, width = 720): Promise<{ cover: Blob | null; pages: number }> {
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
  const doc = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
  const page = await doc.getPage(1);
  const base = page.getViewport({ scale: 1 });
  const viewport = page.getViewport({ scale: width / base.width });
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(viewport.width);
  canvas.height = Math.round(viewport.height);
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, canvas.width, canvas.height);
  await page.render({ canvasContext: ctx, viewport }).promise;
  const cover = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/webp", 0.8));
  const pages = doc.numPages;
  await doc.destroy();
  return { cover, pages };
}
