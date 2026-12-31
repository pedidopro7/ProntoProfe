import type { Metadata, Viewport } from "next";
import { Caveat, Inter, Nunito } from "next/font/google";
import "./globals.css";
import { SwRegister } from "@/components/sw-register";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });
const nunito = Nunito({ subsets: ["latin"], variable: "--font-nunito", weight: ["700", "800", "900"], display: "swap" });
/** Letra de quem preenche a folha: só no cabeçalho da tela de início. */
const caveat = Caveat({ subsets: ["latin"], variable: "--font-caveat", weight: "700", display: "swap", preload: false });

const site = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(site),
  title: { default: "ProntoProfe — Sua aula pronta. Seu tempo de volta.", template: "%s · ProntoProfe" },
  description:
    "Atividades, avaliações, jogos e ferramentas pedagógicas alinhados ao currículo da sua rede. Menos tempo preparando aulas, mais tempo para a sua vida.",
  applicationName: "ProntoProfe",
  appleWebApp: { capable: true, title: "ProntoProfe", statusBarStyle: "default" },
  openGraph: {
    type: "website", locale: "pt_BR", siteName: "ProntoProfe",
    title: "ProntoProfe — Sua aula pronta. Seu tempo de volta.",
    description: "Materiais pedagógicos prontos e ferramentas para a rotina do professor do Ensino Fundamental I.",
    images: [{ url: "/og-image.png", width: 1200, height: 630, alt: "ProntoProfe" }],
  },
  twitter: { card: "summary_large_image" },
  icons: { apple: "/apple-touch-icon.png" },
};

export const viewport: Viewport = { themeColor: "#0B2D5B", width: "device-width", initialScale: 1, viewportFit: "cover" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" className={`${inter.variable} ${nunito.variable} ${caveat.variable}`}>
      <body className="min-h-dvh antialiased">
        {children}
        <SwRegister />
      </body>
    </html>
  );
}
