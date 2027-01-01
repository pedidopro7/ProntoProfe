export function brl(cents: number) {
  return (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}
export function dateBR(d: string | Date | null | undefined, opts: Intl.DateTimeFormatOptions = { day: "2-digit", month: "2-digit", year: "numeric" }) {
  if (!d) return "—";
  const date = typeof d === "string" ? new Date(d.length === 10 ? d + "T12:00:00" : d) : d;
  return date.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo", ...opts });
}
/** Primeiro nome com inicial maiúscula; sem nome, "professor(a)". */
export function firstName(name?: string | null) {
  const n = (name ?? "").trim().split(/\s+/)[0];
  return n ? n[0].toUpperCase() + n.slice(1) : "professor(a)";
}
/** "Maria Aparecida Souza" -> "Maria A. S." */
export function abbreviateName(name?: string | null) {
  const parts = (name ?? "").trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "";
  return [parts[0], ...parts.slice(1).map((p) => p[0].toUpperCase() + ".")].join(" ");
}
export function slugify(s: string) {
  return s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 80);
}
/** Data de hoje (AAAA-MM-DD) no fuso de São Paulo — o servidor roda em UTC. */
export function todaySP(d: Date = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
}

/** Dia de publicação escolhido no painel (AAAA-MM-DD) → meia-noite em São Paulo. A rotina diária publica às 6h17. Nulo se não for um dia futuro. */
export function scheduleISO(day: string, now: Date = new Date()) {
  return /^\d{4}-\d{2}-\d{2}$/.test(day) && day > todaySP(now) ? `${day}T00:00:00-03:00` : null;
}

/** "Chrome · Windows" a partir do user-agent (lista de aparelhos legível para o professor). */
export function deviceName(ua: string | null | undefined) {
  if (!ua) return "Dispositivo";
  const browser = /Edg\//.test(ua) ? "Edge" : /OPR\/|Opera/.test(ua) ? "Opera" : /SamsungBrowser/.test(ua) ? "Samsung Internet"
    : /Firefox\//.test(ua) ? "Firefox" : /Chrome\/|CriOS/.test(ua) ? "Chrome" : /Safari\//.test(ua) ? "Safari" : "Navegador";
  const os = /iPhone/.test(ua) ? "iPhone" : /iPad/.test(ua) ? "iPad" : /Android/.test(ua) ? "Android" : /Windows/.test(ua) ? "Windows"
    : /Mac OS X|Macintosh/.test(ua) ? "Mac" : /CrOS/.test(ua) ? "Chromebook" : /Linux/.test(ua) ? "Linux" : "";
  return os ? `${browser} · ${os}` : browser;
}
