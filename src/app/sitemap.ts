import type { MetadataRoute } from "next";
export default function sitemap(): MetadataRoute.Sitemap {
  const site = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";
  return ["", "/amostras", "/planner2027", "/cadastrar", "/entrar", "/termos", "/privacidade", "/politica-de-assinatura", "/contato"]
    .map((p) => ({ url: site + p, changeFrequency: "weekly" as const, priority: p === "" ? 1 : 0.6 }));
}
