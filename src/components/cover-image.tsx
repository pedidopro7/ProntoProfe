"use client";
import Image from "next/image";
import { useState } from "react";

/** Capa da folha. Se a imagem não carregar (rede ruim, arquivo fora do ar), avisa em vez de deixar um quadro vazio. */
export function CoverImage({ src, alt, sizes, priority }: { src: string; alt: string; sizes: string; priority?: boolean }) {
  const [failed, setFailed] = useState(false);
  if (failed) return <span className="absolute inset-0 grid place-items-center bg-navy-50 p-2 text-center text-xs font-semibold text-navy">Prévia indisponível agora</span>;
  return <Image src={src} alt={alt} fill sizes={sizes} className="object-cover object-top" priority={priority} onError={() => setFailed(true)} />;
}
