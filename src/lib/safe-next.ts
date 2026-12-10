/** Só caminhos internos: recusa "//host", "/\\host" e qualquer coisa que o navegador normalize para outro domínio. */
export function safeNext(n: FormDataEntryValue | null) {
  const s = typeof n === "string" ? n : "";
  if (!/^\/(?![\/\\])/.test(s) || /[\\\s]/.test(s)) return "/app";
  try {
    const u = new URL(s, "https://prontoprofe.invalid");
    return u.origin === "https://prontoprofe.invalid" ? u.pathname + u.search + u.hash : "/app";
  } catch { return "/app"; }
}
