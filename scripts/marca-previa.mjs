/** Aplica a marca d'água das prévias (public/previa-marca.png) a uma miniatura. Nunca envie miniatura limpa: o bucket é público. */
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
const sharp = createRequire(import.meta.url)("sharp");
const MARK = fileURLToPath(new URL("../public/previa-marca.png", import.meta.url));

export async function stamp(file) {
  const { data, info } = await sharp(file).flatten({ background: "#fff" }).resize({ width: 720 }).png().toBuffer({ resolveWithObject: true });
  const mark = await sharp(MARK).resize(info.width, info.height, { fit: "fill" }).toBuffer();
  return sharp(data).composite([{ input: mark }]).webp({ quality: 74 }).toBuffer();
}
