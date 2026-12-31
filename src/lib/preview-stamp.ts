"use client";
/** Marca d'água das prévias: deixa conferir a folha, mas não aplicá-la com a turma a partir de um print. */
const W = 720;

/** Canvas com a folha (largura padrão das prévias) → imagem leve com a marca por cima. */
export async function stampPreview(source: CanvasImageSource & { width: number; height: number }): Promise<Blob> {
  const mark = new Image();
  mark.src = "/previa-marca.png";
  await mark.decode(); // sem a marca, não gera prévia: o erro sobe para quem chamou
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = Math.round((source.height * W) / source.width);
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
  ctx.drawImage(mark, 0, 0, canvas.width, canvas.height);
  const out = (type: string, q: number) => new Promise<Blob | null>((r) => canvas.toBlob(r, type, q));
  const webp = await out("image/webp", 0.74);
  // Safari não grava webp: cai para jpeg
  const blob = webp?.type === "image/webp" ? webp : await out("image/jpeg", 0.82);
  if (!blob) throw new Error("Não foi possível gerar a prévia.");
  return blob;
}

export const previewExt = (b: Blob) => (b.type === "image/webp" ? "webp" : "jpg");
