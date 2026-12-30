import type { NextConfig } from "next";

const SUPABASE = "https://vllcgvjkzpttxypbvjhi.supabase.co";

const securityHeaders = [
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
  // CSP: o essencial é aplicado; a política completa roda em modo relatório até ser validada em produção
  { key: "Content-Security-Policy", value: "object-src 'none'; base-uri 'self'; frame-ancestors 'none'" },
  { key: "Content-Security-Policy-Report-Only", value: [
    "default-src 'self'",
    "script-src 'self' 'unsafe-inline'",
    "style-src 'self' 'unsafe-inline'",
    `img-src 'self' data: blob: ${SUPABASE}`,
    "font-src 'self' data:",
    `connect-src 'self' ${SUPABASE} ${SUPABASE.replace("https://", "wss://")}`,
    "worker-src 'self' blob:",
    "frame-src 'self' blob:",
    "form-action 'self'",
    "object-src 'none'", "base-uri 'self'", "frame-ancestors 'none'",
  ].join("; ") },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  images: { remotePatterns: [{ protocol: "https", hostname: "vllcgvjkzpttxypbvjhi.supabase.co", pathname: "/storage/v1/object/public/**" }] },
  // PDFs demonstrativos ficam fora de /public e só saem pela rota protegida
  outputFileTracingIncludes: { "/api/download/[id]": ["./content/**/*"] },
  // landing estática do Planner 2027 (public/planner2027/pagina.html)
  async rewrites() { return [
    { source: "/planner2027", destination: "/planner2027/pagina.html" },
    { source: "/fundadoras", destination: "/fundadoras/pagina.html" }, // oferta de 50 vagas: tirar do ar ao esgotar
  ]; },
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      { source: "/sw.js", headers: [{ key: "Cache-Control", value: "no-cache" }, { key: "Service-Worker-Allowed", value: "/" }] },
    ];
  },
};

export default nextConfig;
